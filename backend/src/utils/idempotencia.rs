//! Idempotencia de `POST /postas` por header `Idempotency-Key`.
//! Guarda (user_id, key) → (body, location) en memoria con TTL de 24h,
//! con el mismo patrón en-memoria que `limites.rs`: vale para una sola
//! instancia; con varias instancias un reintento puede crear otra posta.
//! La key es uuid v4 del cliente: formato inválido es 400 (fail closed en
//! validación barata); misma key de otro usuario crea normal (namespaces
//! separados por user_id); sin header el comportamiento no cambia.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use uuid::Uuid;

use crate::utils::error::AppError;

/// Cuánto vive una respuesta guardada: reintentos del mismo día la reusan.
pub const TTL_SECS: u64 = 24 * 60 * 60;

struct Guardada {
    cuerpo: String,
    location: String,
    creada: Instant,
}

static REGISTRO: Mutex<Option<HashMap<(Uuid, String), Guardada>>> =
    Mutex::new(None);

fn purgar(mapa: &mut HashMap<(Uuid, String), Guardada>) {
    let ahora = Instant::now();
    mapa.retain(|_, g| ahora.duration_since(g.creada) < Duration::from_secs(TTL_SECS));
}

/// Valida el header crudo: ausente → `None` (flujo actual); presente con
/// formato uuid v4 → la key normalizada; cualquier otro valor → 400.
pub fn normalizar(raw: Option<&str>) -> Result<Option<String>, AppError> {
    let Some(v) = raw else { return Ok(None) };
    let v = v.trim();
    let id = Uuid::parse_str(v)
        .map_err(|_| AppError::Validation("Idempotency-Key inválida: mandá un uuid v4".to_string()))?;
    if id.get_version() != Some(uuid::Version::Random) {
        return Err(AppError::Validation(
            "Idempotency-Key inválida: mandá un uuid v4".to_string(),
        ));
    }
    Ok(Some(id.to_string()))
}

/// Busca una respuesta guardada vigente para (user, key).
pub fn buscar(user: &Uuid, key: &str) -> Option<(String, String)> {
    let mut g = REGISTRO.lock().unwrap_or_else(|e| e.into_inner());
    let mapa = g.get_or_insert_with(HashMap::new);
    purgar(mapa);
    mapa
        .get(&(*user, key.to_string()))
        .map(|e| (e.cuerpo.clone(), e.location.clone()))
}

/// Guarda la respuesta 201 para reusarla ante reintentos con la misma key.
pub fn guardar(user: &Uuid, key: &str, cuerpo: String, location: String) {
    let mut g = REGISTRO.lock().unwrap_or_else(|e| e.into_inner());
    let mapa = g.get_or_insert_with(HashMap::new);
    purgar(mapa);
    mapa.insert(
        (*user, key.to_string()),
        Guardada {
            cuerpo,
            location,
            creada: Instant::now(),
        },
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ttl_documentado_en_24h() {
        assert_eq!(TTL_SECS, 24 * 60 * 60);
    }

    #[test]
    fn ausente_da_none_y_uuid_v4_pasa() {
        assert!(normalizar(None).unwrap().is_none());
        let k = Uuid::new_v4().to_string();
        assert_eq!(normalizar(Some(&k)).unwrap(), Some(k));
    }

    #[test]
    fn formato_invalido_o_no_v4_es_400() {
        assert!(matches!(
            normalizar(Some("no-uuid")),
            Err(AppError::Validation(_))
        ));
        assert!(matches!(
            normalizar(Some("123e4567-e89b-12d3-a456-426614174000")),
            Err(AppError::Validation(_))
        ));
    }

    #[test]
    fn namespaces_separados_por_usuario() {
        let a = Uuid::new_v4();
        let b = Uuid::new_v4();
        let k = Uuid::new_v4().to_string();
        guardar(&a, &k, "{}".to_string(), "/postas/x".to_string());
        assert!(buscar(&a, &k).is_some());
        assert!(buscar(&b, &k).is_none());
    }
}
