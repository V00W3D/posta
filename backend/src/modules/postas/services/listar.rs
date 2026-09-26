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
    Ok(execute_con_total(limit, offset).await?.0)
}

/// Lista paginado y además devuelve total sin paginar más los valores
/// normalizados (misma vista `v_postas_activas` que el listado).
pub async fn execute_con_total(
    limit: Option<i64>,
    offset: Option<i64>,
) -> Result<(Vec<Posta>, i64, i64, i64), AppError> {
    let limit = normalizar_limite(limit);
    let offset = offset.unwrap_or(0).max(0);
    let filas = Postas::listar(limit, offset).await?;
    let total = Postas::contar().await?;
    Ok((filas, total, limit, offset))
}

/// `true` si quedan filas fuera de la página actual (borde: igual es `false`).
pub fn tiene_mas(total: i64, offset: i64, limit: i64) -> bool {
    offset + limit < total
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

    #[test]
    fn has_more_en_el_borde() {
        assert!(tiene_mas(10, 0, 5));
        assert!(!tiene_mas(10, 5, 5));
        assert!(!tiene_mas(5, 0, 5));
        assert!(!tiene_mas(0, 0, 100));
    }
}
