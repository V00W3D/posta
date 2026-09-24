//! Categoría del catálogo: slug estable más presentación para la UI.

use serde::Serialize;
use utoipa::ToSchema;

use crate::utils::error::AppError;

/// Categoría activa del catálogo (`GET /categorias`).
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = Categoria)]
pub struct Categoria {
    /// Clave estable de negocio (viaja en `Posta.categoria`).
    pub slug: String,
    /// Etiqueta en español para la UI.
    pub label_es: String,
    /// Color de acento en hex (`#rrggbb`).
    pub accent_hex: String,
}

impl crate::utils::db::FromRow for Categoria {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        let mala = |c: &str| AppError::internal(format!("categoria con columna rota: {c}"));
        Ok(Self {
            slug: row.try_get("slug").map_err(|_| mala("slug"))?,
            label_es: row.try_get("label_es").map_err(|_| mala("label_es"))?,
            accent_hex: row
                .try_get("accent_hex")
                .map_err(|_| mala("accent_hex"))?,
        })
    }
}
