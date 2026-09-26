//! Hub del tablero en vivo: eventos de broadcast en memoria.
//! Los services publican acá después de persistir; el WS solo reemite.

use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;

/// Evento que viaja por el WS: qué cambió en el tablero común.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "tipo", rename_all = "lowercase")]
pub enum EventoTablero {
    /// Un papelito se movió (id + coords nuevas).
    Movida { id: String, x: f64, y: f64 },
    /// Se publicó una posta nueva (el cliente recarga la lista).
    Creada { id: String },
    /// Se resolvió una posta (el cliente recarga la lista).
    Resuelta { id: String },
    /// Se borró una posta (el cliente recarga la lista).
    Borrada { id: String },
}

/// Publica un movimiento ya persistido por el service de posición.
pub fn movida(id: &uuid::Uuid, x: f64, y: f64) {
    let _ = hub().send(EventoTablero::Movida {
        id: id.to_string(),
        x,
        y,
    });
}

/// Publica el alta ya persistida por el service de crear.
pub fn creada(id: &uuid::Uuid) {
    let _ = hub().send(EventoTablero::Creada { id: id.to_string() });
}

/// Publica la resolución ya persistida por el service de resolver.
pub fn resuelta(id: &uuid::Uuid) {
    let _ = hub().send(EventoTablero::Resuelta { id: id.to_string() });
}

/// Publica la baja ya persistida por el service de borrar.
pub fn borrada(id: &uuid::Uuid) {
    let _ = hub().send(EventoTablero::Borrada { id: id.to_string() });
}

/// Suscribe un lector al hub (el handler del WS lo usa por conexión).
pub fn suscribir() -> broadcast::Receiver<EventoTablero> {
    hub().subscribe()
}

/// Emisor global del hub (capacidad 64: si un lector se atrasa, pierde y reengancha con recarga).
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
        };
        let v = serde_json::to_value(&ev).unwrap();
        assert_eq!(
            v,
            serde_json::json!({"tipo":"movida","id":id.to_string(),"x":120.0,"y":80.0})
        );
        let de_vuelta: EventoTablero = serde_json::from_value(v).unwrap();
        assert_eq!(de_vuelta, ev);
    }

    // Las de ciclo de vida viajan sin coords: el cliente recarga la lista.
    #[test]
    fn contrato_ciclo_de_vida_serializa() {
        for (ev, tipo) in [
            (
                EventoTablero::Creada { id: "a".into() },
                "creada",
            ),
            (
                EventoTablero::Resuelta { id: "b".into() },
                "resuelta",
            ),
            (
                EventoTablero::Borrada { id: "c".into() },
                "borrada",
            ),
        ] {
            let v = serde_json::to_value(&ev).unwrap();
            assert_eq!(v.get("tipo").and_then(|t| t.as_str()), Some(tipo));
            let de_vuelta: EventoTablero = serde_json::from_value(v).unwrap();
            assert_eq!(de_vuelta, ev);
        }
    }
}
