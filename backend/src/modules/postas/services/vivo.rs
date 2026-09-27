//! Hub del tablero en vivo: eventos de broadcast en memoria.
//! Los services publican acá después de persistir; el WS solo reemite.

use std::sync::OnceLock;
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;

/// Evento que viaja por el WS: qué cambió en el tablero común.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "tipo", rename_all = "lowercase")]
pub enum EventoTablero {
    /// Un papelito se movió (id + coords nuevas + actor opcional).
    Movida {
        id: String,
        x: f64,
        y: f64,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        actor: Option<String>,
    },
    /// Se publicó una posta nueva (el cliente recarga la lista).
    Creada {
        id: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        actor: Option<String>,
    },
    /// Se resolvió una posta (el cliente recarga la lista).
    Resuelta {
        id: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        actor: Option<String>,
    },
    /// Se borró una posta (el cliente recarga la lista).
    Borrada {
        id: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        actor: Option<String>,
    },
    /// Cuántos vecinos miran el tablero (sin identidad).
    Presencia { n: usize },
    /// El lector se atrasó (cap 64) y perdió eventos: el cliente recarga
    /// la lista (el frontend viejo lo ignora sin romperse: tipo desconocido).
    Resync,
}

/// Versión del envelope de eventos del WS (aditivo: el parser ignora desconocidos).
pub const ENVELOPE_V: u8 = 1;

/// Milisegundos unix ahora (campo `ts` del envelope).
fn ahora_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Contador monótono de eventos del hub (campo `seq` del envelope, aditivo).
static SEQ: AtomicU64 = AtomicU64::new(0);

/// Envuelve un evento en el envelope versionado `{v: 1, ts, id, ...evento}`:
/// suma versión y timestamp sin tocar los campos del evento (aditivo; el
/// parser del frontend ignora desconocidos).
pub fn envolver(ev: &EventoTablero) -> serde_json::Value {
    let mut v = serde_json::to_value(ev).unwrap_or(serde_json::Value::Null);
    if let serde_json::Value::Object(ref mut mapa) = v {
        mapa.insert("v".to_string(), serde_json::json!(ENVELOPE_V));
        mapa.insert("ts".to_string(), serde_json::json!(ahora_ms()));
        mapa.insert(
            "seq".to_string(),
            serde_json::json!(SEQ.fetch_add(1, Ordering::Relaxed)),
        );
    }
    v
}

/// Serializa un evento ya envuelto a texto para el socket.
pub fn texto(ev: &EventoTablero) -> String {
    serde_json::to_string(&envolver(ev))
        .unwrap_or_else(|_| "{\"tipo\":\"presencia\",\"n\":0}".to_string())
}

/// Publica un movimiento ya persistido por el service de posición.
/// Sin suscriptores el broadcast falla: se ignora a propósito (no hay a
/// quién avisar y el dato ya está persistido, no se pierde nada).
pub fn movida(id: &uuid::Uuid, x: f64, y: f64, actor: Option<String>) {
    let _ = hub().send(EventoTablero::Movida {
        id: id.to_string(),
        x,
        y,
        actor,
    });
}

/// Publica el alta ya persistida por el service de crear.
pub fn creada(id: &uuid::Uuid, actor: Option<String>) {
    let _ = hub().send(EventoTablero::Creada {
        id: id.to_string(),
        actor,
    });
}

/// Publica la resolución ya persistida por el service de resolver.
pub fn resuelta(id: &uuid::Uuid, actor: Option<String>) {
    let _ = hub().send(EventoTablero::Resuelta {
        id: id.to_string(),
        actor,
    });
}

/// Publica la baja ya persistida por el service de borrar.
pub fn borrada(id: &uuid::Uuid, actor: Option<String>) {
    let _ = hub().send(EventoTablero::Borrada {
        id: id.to_string(),
        actor,
    });
}

/// Cuántos lectores hay suscriptos ahora (para presencia).
pub fn suscriptos() -> usize {
    hub().receiver_count()
}

/// Emite presencia throttled (no más de 1/s): quién llama pasa n actual.
pub fn presencia(n: usize) {
    let ahora = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    let ultimo = ULTIMA_PRESENCIA.load(Ordering::Relaxed);
    if ahora.saturating_sub(ultimo) < 1000 {
        return;
    }
    ULTIMA_PRESENCIA.store(ahora, Ordering::Relaxed);
    let _ = hub().send(EventoTablero::Presencia { n });
}

static ULTIMA_PRESENCIA: AtomicU64 = AtomicU64::new(0);

/// Suscribe un lector al hub (el handler del WS lo usa por conexión).
pub fn suscribir() -> broadcast::Receiver<EventoTablero> {
    hub().subscribe()
}

/// Resuelve el username del autor para el campo `actor` (best-effort: si
/// falla, el evento viaja con `actor: None` y el frente muestra "Alguien").
pub async fn actor_de(author_id: &uuid::Uuid) -> Option<String> {
    let fila = crate::utils::db::query_opt(
        "SELECT username FROM users WHERE id = $1 AND deleted = FALSE",
        &[author_id],
    )
    .await
    .ok()?;
    fila?.try_get::<_, String>("username").ok()
}

/// Emisor global del hub (capacidad 64: si un lector se atrasa pierde y el
/// controlador le manda `resync` para que recargue en vez de quedar a medias).
fn hub() -> &'static broadcast::Sender<EventoTablero> {
    static HUB: OnceLock<broadcast::Sender<EventoTablero>> = OnceLock::new();
    HUB.get_or_init(|| broadcast::channel(64).0)
}

#[cfg(test)]
mod tests {
    use super::*;

    // El contrato del mensaje: serializa al JSON que espera el frontend.
    #[test]
    fn contrato_movida_serializa() {
        let id = uuid::Uuid::nil();
        let ev = EventoTablero::Movida {
            id: id.to_string(),
            x: 120.0,
            y: 80.0,
            actor: Some("beto".to_string()),
        };
        let v = serde_json::to_value(&ev).unwrap();
        assert_eq!(
            v,
            serde_json::json!({"tipo":"movida","id":id.to_string(),"x":120.0,"y":80.0,"actor":"beto"})
        );
        let de_vuelta: EventoTablero = serde_json::from_value(v).unwrap();
        assert_eq!(de_vuelta, ev);
    }

    // Sin actor viaja igual y el frente muestra "Alguien".
    #[test]
    fn contrato_sin_actor_omite_campo() {
        let ev = EventoTablero::Creada {
            id: "a".into(),
            actor: None,
        };
        let v = serde_json::to_value(&ev).unwrap();
        assert_eq!(v, serde_json::json!({"tipo":"creada","id":"a"}));
        // Tolera mensajes viejos sin actor.
        let vieja: EventoTablero =
            serde_json::from_value(serde_json::json!({"tipo":"creada","id":"a"})).unwrap();
        assert_eq!(vieja, ev);
    }

    // Las de ciclo de vida viajan sin coords: el cliente recarga la lista.
    #[test]
    fn contrato_ciclo_de_vida_serializa() {
        for (ev, tipo) in [
            (
                EventoTablero::Creada {
                    id: "a".into(),
                    actor: None,
                },
                "creada",
            ),
            (
                EventoTablero::Resuelta {
                    id: "b".into(),
                    actor: Some("ana".into()),
                },
                "resuelta",
            ),
            (
                EventoTablero::Borrada {
                    id: "c".into(),
                    actor: None,
                },
                "borrada",
            ),
        ] {
            let v = serde_json::to_value(&ev).unwrap();
            assert_eq!(v.get("tipo").and_then(|t| t.as_str()), Some(tipo));
            let de_vuelta: EventoTablero = serde_json::from_value(v).unwrap();
            assert_eq!(de_vuelta, ev);
        }
    }

    // Presencia: solo el conteo, sin identidad.
    #[test]
    fn contrato_presencia_serializa() {
        let v = serde_json::to_value(&EventoTablero::Presencia { n: 3 }).unwrap();
        assert_eq!(v, serde_json::json!({"tipo":"presencia","n":3}));
        let de_vuelta: EventoTablero = serde_json::from_value(v).unwrap();
        assert_eq!(de_vuelta, EventoTablero::Presencia { n: 3 });
    }

    // El envelope suma `v: 1`, `ts` e `seq` sin tocar los campos del evento.
    #[test]
    fn envelope_versionado_aditivo() {
        let ev = EventoTablero::Creada {
            id: "a".into(),
            actor: None,
        };
        let v = envolver(&ev);
        assert_eq!(v.get("v").and_then(|x| x.as_u64()), Some(1));
        assert!(v.get("ts").and_then(|x| x.as_u64()).is_some());
        assert!(v.get("seq").and_then(|x| x.as_u64()).is_some());
        assert_eq!(v.get("tipo").and_then(|t| t.as_str()), Some("creada"));
        assert_eq!(v.get("id").and_then(|t| t.as_str()), Some("a"));
        // El evento pelado sigue parseando (compat: el parser ignora `v`/`ts`).
        let pelado = serde_json::to_value(&ev).unwrap();
        let de_vuelta: EventoTablero = serde_json::from_value(pelado).unwrap();
        assert_eq!(de_vuelta, ev);
    }

    // Cada envelope lleva `seq` único y monótono (dedup del cliente).
    #[test]
    fn envelope_id_unico_y_monotono() {
        let ev = EventoTablero::Presencia { n: 1 };
        let a = envolver(&ev).get("seq").and_then(|x| x.as_u64()).unwrap();
        let b = envolver(&ev).get("seq").and_then(|x| x.as_u64()).unwrap();
        assert!(b > a, "id no avanza: {a} -> {b}");
    }

    // `resync`: el lector atrasado (Lagged, cap 64) pide recarga explícita.
    #[test]
    fn resync_pide_recarga() {
        let v = serde_json::to_value(&EventoTablero::Resync).unwrap();
        assert_eq!(v, serde_json::json!({"tipo":"resync"}));
        let txt = texto(&EventoTablero::Resync);
        let de_env: serde_json::Value = serde_json::from_str(&txt).unwrap();
        assert_eq!(de_env.get("tipo").and_then(|t| t.as_str()), Some("resync"));
        assert!(de_env.get("seq").and_then(|x| x.as_u64()).is_some());
    }
}
