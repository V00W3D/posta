//! Posta de la cartelera: la unidad pública que ve el vecino.
//! Sale de `v_postas_activas` (no borrada, no resuelta, vigente) o de la
//! fila recién creada/resuelta; el service la pide en ese formato.

use chrono::{DateTime, Utc};
use serde::Serialize;
use utoipa::ToSchema;

use crate::utils::error::AppError;

/// Posta activa tal como la consume el frontend (`domain/posta.ts`).
/// El detalle (`GET /postas/{id}`) la devuelve con `items` cargados;
/// el feed la lista con `items` vacío (el frontend ignora la clave extra).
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
    /// Posición X en el tablero libre (px, null = abanico inicial).
    pub pos_x: Option<f64>,
    /// Posición Y en el tablero libre (px, null = abanico inicial).
    pub pos_y: Option<f64>,
    /// Cómo se resuelve: `consenso`, `claim` o `expira`.
    pub regla_resolucion: String,
    /// Si ya se resolvió.
    pub resolved: bool,
    /// Si tiene una reserva activa (claim vigente, expira en 24 h de forma perezosa).
    pub reservada: bool,
    /// Cuándo se publicó.
    #[schema(value_type = String)]
    pub created_at: DateTime<Utc>,
    /// Cuándo vence (null = fija, sin vencimiento).
    #[schema(value_type = Option<String>)]
    pub expires_at: Option<DateTime<Utc>>,
    /// Items estructurados (`posta_items`, ordenados por `position`).
    /// El feed los trae vacíos; el detalle los carga.
    #[serde(default)]
    pub items: Vec<PostaItem>,
    /// Estilo visual del papelito (borde/intensidad/textura/fuente).
    pub estilo: serde_json::Value,
}

/// Item estructurado de una posta: renglón de `posta_items` con payload
/// libre según el kind (attribute: {key, value}; location: {lat, lng};
/// date: {start, ...}; url/image: {url, ...}).
#[derive(Serialize, Debug, Clone, PartialEq, ToSchema)]
#[schema(as = PostaItem)]
pub struct PostaItem {
    /// Kind del item: location, date, url, image o attribute.
    pub kind: String,
    /// Etiqueta visible o null.
    pub label: Option<String>,
    /// Payload libre según el kind.
    pub data: serde_json::Value,
    /// Orden dentro de la posta (1..N).
    #[schema(value_type = i16)]
    pub position: i16,
}

impl crate::utils::db::FromRow for PostaItem {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        let mala = |c: &str| AppError::internal(format!("item con columna rota: {c}"));
        // Simétrico al alta (`insertar_items` guarda `($4::TEXT)::JSONB`):
        // se lee como TEXT y se parsea, porque tokio-postgres no trae
        // conversión nativa a serde_json::Value sin feature extra.
        let crudo: String = row.try_get("data").map_err(|_| mala("data"))?;
        let data: serde_json::Value =
            serde_json::from_str(&crudo).map_err(|e| mala(&format!("data rota: {e}")))?;
        Ok(Self {
            kind: row.try_get("kind").map_err(|_| mala("kind"))?,
            label: row.try_get("label").map_err(|_| mala("label"))?,
            data,
            position: row.try_get("position").map_err(|_| mala("position"))?,
        })
    }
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
            pos_x: row.try_get("pos_x").map_err(|_| mala("pos_x"))?,
            pos_y: row.try_get("pos_y").map_err(|_| mala("pos_y"))?,
            regla_resolucion: row
                .try_get("regla_resolucion")
                .map_err(|_| mala("regla_resolucion"))?,
            resolved: row.try_get("resolved").map_err(|_| mala("resolved"))?,
            reservada: row.try_get("reservada").map_err(|_| mala("reservada"))?,
            created_at: row.try_get("created_at").map_err(|_| mala("created_at"))?,
            expires_at: row.try_get("expires_at").map_err(|_| mala("expires_at"))?,
            estilo: {
                let crudo: String = row.try_get("estilo").map_err(|_| mala("estilo"))?;
                serde_json::from_str(&crudo).map_err(|e| mala(&format!("estilo roto: {e}")))?
            },
            // El feed no hace join a items: sale vacío y el detalle lo carga.
            items: Vec::new(),
        })
    }
}
