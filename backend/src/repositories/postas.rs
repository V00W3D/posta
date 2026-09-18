// TYPE: Contract
// ROLE: Persistencia de postas — modelo + lecturas.
// RESPONSIBILITY: PostaOut, selects y relectura por id. Lo usan
//                  handlers/read_postas, resolve_posta y write_postas.
// DEFINES: PostaOut, SELECT_ACTIVE, SELECT_TABLE, parse_uuid, read_posta.

use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::{FromRow, QueryBuilder};
use uuid::Uuid;

use crate::db::POOL;
use crate::error::AppError;

pub const SELECT_ACTIVE: &str = "id, author_id, author_username, categoria, titulo, cuerpo, tag, lat, lng, zone, regla_resolucion, resolved, created_at, expires_at FROM v_postas_activas";
pub const SELECT_TABLE: &str = "p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.lat, p.lng, p.zone, p.regla_resolucion, p.resolved, p.created_at, p.expires_at FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id";

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct PostaOut {
    pub id: Uuid,
    pub author_id: Uuid,
    pub author_username: String,
    pub categoria: String,
    pub titulo: String,
    pub cuerpo: String,
    pub tag: Option<String>,
    pub lat: Option<f64>,
    pub lng: Option<f64>,
    pub zone: Option<String>,
    pub regla_resolucion: String,
    pub resolved: bool,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

pub fn parse_uuid(raw: &str) -> Result<Uuid, AppError> {
    Uuid::parse_str(raw).map_err(|_| AppError::Validation("el id debe ser un UUID válido".into()))
}

/// Relee una posta por id desde una vista/tabla. 404 si no está activa.
/// Usa QueryBuilder porque el FROM + columna id varían (vista vs join).
pub async fn read_posta(id: Uuid, select: &str, pk: &str) -> Result<PostaOut, AppError> {
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(select).push(" WHERE ").push(pk).push(" = ").push_bind(id);
    qb.build_query_as::<PostaOut>()
        .fetch_optional(&*POOL)
        .await?
        .ok_or(AppError::NotFound)
}
