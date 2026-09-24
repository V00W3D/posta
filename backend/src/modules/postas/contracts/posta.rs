//! Posta de la cartelera: la unidad pública que ve el vecino.
//! Sale de `v_postas_activas` (no borrada, no resuelta, vigente) o de la
//! fila recién creada/resuelta; el service la pide en ese formato.

use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::utils::error::AppError;

/// Posta activa tal como la consume el frontend (`domain/posta.ts`).
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = Posta)]
pub struct Posta {
    /// Id de la posta, en formato uuid.
    #[schema(value_type = String)]
    pub id: uuid::Uuid,
    /// Id del autor, en formato uuid.
    #[schema(value_type = String)]
    pub author_id: uuid::Uuid,
    /// Nombre del autor.
    pub author_username: String,
    /// Slug de categoría del catálogo.
    pub categoria: String,
    /// Título (3 a 120 caracteres).
    pub titulo: String,
    /// Cuerpo (hasta 2000 caracteres).
    pub cuerpo: String,
    /// Etiqueta libre o null.
    pub tag: Option<String>,
    /// Foto (URL) o null.
    pub foto: Option<String>,
    /// Latitud o null.
    pub lat: Option<f64>,
    /// Longitud o null.
    pub lng: Option<f64>,
    /// Zona declarada o null.
    pub zone: Option<String>,
    /// Cómo se resuelve: `consenso`, `claim` o `expira`.
    pub regla_resolucion: String,
    /// Si ya se resolvió.
    pub resolved: bool,
    /// Cuándo se publicó.
    #[schema(value_type = String)]
    pub created_at: DateTime<Utc>,
    /// Cuándo vence.
    #[schema(value_type = String)]
    pub expires_at: DateTime<Utc>,
}

impl crate::utils::db::FromRow for Posta {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        let mala = |c: &str| AppError::internal(format!("posta con columna rota: {c}"));
        Ok(Self {
            id: row.try_get("id").map_err(|_| mala("id"))?,
            author_id: row.try_get("author_id").map_err(|_| mala("author_id"))?,
            author_username: row
                .try_get("author_username")
                .map_err(|_| mala("author_username"))?,
            categoria: row.try_get("categoria").map_err(|_| mala("categoria"))?,
            titulo: row.try_get("titulo").map_err(|_| mala("titulo"))?,
            cuerpo: row.try_get("cuerpo").map_err(|_| mala("cuerpo"))?,
            tag: row.try_get("tag").map_err(|_| mala("tag"))?,
            foto: row.try_get("foto").map_err(|_| mala("foto"))?,
            lat: row.try_get("lat").map_err(|_| mala("lat"))?,
            lng: row.try_get("lng").map_err(|_| mala("lng"))?,
            zone: row.try_get("zone").map_err(|_| mala("zone"))?,
            regla_resolucion: row
                .try_get("regla_resolucion")
                .map_err(|_| mala("regla_resolucion"))?,
            resolved: row.try_get("resolved").map_err(|_| mala("resolved"))?,
            created_at: row.try_get("created_at").map_err(|_| mala("created_at"))?,
            expires_at: row.try_get("expires_at").map_err(|_| mala("expires_at"))?,
        })
    }
}
