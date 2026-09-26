//! Service de listado: devuelve la cartelera activa en orden de novedad,
//! con paginado (`limit` default 100 máx 200, `offset` default 0).

use crate::modules::postas::contracts::Posta;
use crate::modules::postas::store::Postas;
use crate::utils::error::AppError;

/// Tope por defecto cuando el cliente no pide `limit`.
pub const DEFAULT_LIMIT: i64 = 100;
/// Tope máximo aunque el cliente pida más.
pub const MAX_LIMIT: i64 = 200;

/// Lista las postas activas (no borradas, no resueltas, vigentes), de nuevas
/// a viejas, con tope y salto ya normalizados.
pub async fn execute(limit: Option<i64>, offset: Option<i64>) -> Result<Vec<Posta>, AppError> {
    let limit = normalizar_limite(limit);
    let offset = offset.unwrap_or(0).max(0);
    Postas::listar(limit, offset).await
}

/// Normaliza el tope: default 100, piso 1, techo 200.
fn normalizar_limite(limit: Option<i64>) -> i64 {
    match limit {
        None => DEFAULT_LIMIT,
        Some(n) => n.clamp(1, MAX_LIMIT),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normaliza_tope_y_salto() {
        assert_eq!(normalizar_limite(None), 100);
        assert_eq!(normalizar_limite(Some(0)), 1);
        assert_eq!(normalizar_limite(Some(50)), 50);
        assert_eq!(normalizar_limite(Some(500)), 200);
    }
}
