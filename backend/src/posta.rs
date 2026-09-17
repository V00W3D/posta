// TYPE: Functional
// ROLE: CRUD de postas: expone endpoints REST sobre v_postas_activas.
// RESPONSIBILITY: Validar entrada, verificar zona y servir listado, detalle, alta, resolución y baja de postas.
// MAIN OPERATION: routes() — monta /postas con sus rutas; usa AuthUser y AppError.

use axum::{
    extract::{Path, Query},
    http::StatusCode,
    Json,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, QueryBuilder};
use uuid::Uuid;
use validator::Validate;

use crate::auth::middleware::AuthUser;
use crate::utils::error::AppError;
use crate::utils::types::{Data, Response};
use crate::utils::validate::validate;

const RESOLUTION_RULES: [&str; 3] = ["consenso", "claim", "expira"];
const SELECT_ACTIVE: &str = "id, author_id, author_username, categoria, titulo, cuerpo, tag, lat, lng, zone, regla_resolucion, resolved, created_at, expires_at FROM v_postas_activas";
const SELECT_TABLE: &str = "p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.lat, p.lng, p.zone, p.regla_resolucion, p.resolved, p.created_at, p.expires_at FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id";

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

#[derive(Debug, Deserialize)]
struct ListQuery {
    q: Option<String>,
    zone: Option<String>,
    categoria: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
struct CreatePostaRequest {
    categoria: String,
    #[validate(length(min = 3, max = 120, message = "titulo must be between 3 and 120 characters"))]
    titulo: String,
    #[serde(default)]
    #[validate(length(max = 2000, message = "cuerpo cannot exceed 2000 characters"))]
    cuerpo: String,
    tag: Option<String>,
    foto: Option<String>,
    lat: Option<f64>,
    lng: Option<f64>,
    zone: Option<String>,
    regla_resolucion: Option<String>,
}

fn parse_uuid(raw: &str) -> Result<Uuid, AppError> {
    Uuid::parse_str(raw).map_err(|_| AppError::Validation("id must be a valid UUID".into()))
}

fn validate_geo_and_rule(p: &CreatePostaRequest) -> Result<(), AppError> {
    if let Some(rule) = &p.regla_resolucion && !RESOLUTION_RULES.contains(&rule.as_str()) {
        return Err(AppError::Validation("regla_resolucion must be one of: consenso, claim, expira".into()));
    }
    if let Some(lat) = p.lat && (!lat.is_finite() || !(-90.0..=90.0).contains(&lat)) {
        return Err(AppError::Validation("lat must be between -90 and 90".into()));
    }
    if let Some(lng) = p.lng && (!lng.is_finite() || !(-180.0..=180.0).contains(&lng)) {
        return Err(AppError::Validation("lng must be between -180 and 180".into()));
    }
    Ok(())
}

async fn list_postas(Query(q): Query<ListQuery>) -> Response<Json<Data<Vec<PostaOut>>>> {
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVE);
    let mut with_where = false;

    if let Some(search) = q.q.as_deref().filter(|s| !s.trim().is_empty()) {
        qb.push(if with_where { " AND " } else { " WHERE " })
            .push("(titulo ILIKE ")
            .push_bind(format!("%{search}%"))
            .push(" OR cuerpo ILIKE ")
            .push_bind(format!("%{search}%"))
            .push(")");
        with_where = true;
    }

    if let Some(zone) = q.zone {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("zone = ").push_bind(zone);
        with_where = true;
    }

    if let Some(categoria) = q.categoria {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("categoria = ").push_bind(categoria);
    }

    qb.push(" ORDER BY created_at DESC LIMIT 50");
    let data: Vec<PostaOut> = qb.build_query_as::<PostaOut>().fetch_all(&*crate::config::pgsql::POOL).await?;
    Ok(Json(Data::new(data)))
}

async fn get_posta(Path(id_raw): Path<String>) -> Response<Json<Data<PostaOut>>> {
    let id = parse_uuid(&id_raw)?;
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVE).push(" WHERE id = ").push_bind(id);
    let data = qb.build_query_as::<PostaOut>().fetch_optional(&*crate::config::pgsql::POOL).await?.ok_or(AppError::NotFound)?;
    Ok(Json(Data::new(data)))
}

async fn create_posta(
    auth: AuthUser,
    Json(payload): Json<CreatePostaRequest>,
) -> Response<(StatusCode, Json<Data<PostaOut>>)> {
    validate(&payload)?;
    validate_geo_and_rule(&payload)?;

    let categoria_id: Uuid = scalar!(
        "SELECT id FROM categorias WHERE slug = $1 AND active = TRUE",
        [&payload.categoria]
    ).map_err(|e| match e {
        AppError::NotFound => AppError::Validation(format!("category '{}' does not exist in active catalog", payload.categoria)),
        other => other,
    })?;

    let effective_zone: Option<String> = match (payload.lat, payload.lng) {
        (Some(lat), Some(lng)) => {
            let zones = crate::geo::load_zones(&crate::config::pgsql::POOL).await?;
            match crate::geo::zone_for_point(&zones, lat, lng) {
                Some(zone) => payload.zone.as_deref().filter(|z| !z.trim().is_empty()).map(|z| z.to_string()).or(Some(zone.name.clone())),
                None => return Err(AppError::Validation("Location is outside verified Posta area (San Miguel de Tucumán)".into())),
            }
        }
        (None, None) => payload.zone.clone(),
        _ => return Err(AppError::Validation("lat and lng must both be provided for postas with location".into())),
    };

    let rule = payload.regla_resolucion.as_deref().unwrap_or("expira");
    let new_id: Uuid = scalar!(
        "INSERT INTO postas (author_id, categoria_id, titulo, cuerpo, tag, foto, lat, lng, zone, regla_resolucion) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id",
        [auth.user_id, categoria_id, payload.titulo, payload.cuerpo, payload.tag, payload.foto, payload.lat, payload.lng, effective_zone, rule]
    )?;

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVE).push(" WHERE id = ").push_bind(new_id);
    let data = qb.build_query_as::<PostaOut>().fetch_optional(&*crate::config::pgsql::POOL).await?
        .ok_or(AppError::NotFound)?;
    Ok((StatusCode::CREATED, Json(Data::new(data))))
}

async fn resolve_posta(
    auth: AuthUser,
    Path(id_raw): Path<String>,
) -> Response<Json<Data<PostaOut>>> {
    let id = parse_uuid(&id_raw)?;

    let affected = crate::x!(
        "UPDATE postas SET resolved = TRUE, resolved_by = $2 WHERE id = $1 AND deleted = FALSE AND expires_at > now()",
        [id, auth.user_id]
    )?;
    if affected == 0 { return Err(AppError::NotFound); }

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_TABLE).push(" WHERE p.id = ").push_bind(id);
    let data = qb.build_query_as::<PostaOut>().fetch_optional(&*crate::config::pgsql::POOL).await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(Data::new(data)))
}

async fn delete_posta(
    _auth: AuthUser,
    Path(id_raw): Path<String>,
) -> Response<StatusCode> {
    let id = parse_uuid(&id_raw)?;
    let affected = crate::x!(
        "UPDATE postas SET deleted_at = now() WHERE id = $1 AND deleted = FALSE AND resolved = FALSE AND expires_at > now()",
        [id]
    )?;
    if affected == 0 { return Err(AppError::NotFound); }
    Ok(StatusCode::NO_CONTENT)
}

pub fn routes() -> axum::Router {
    r!(
        ("GET",    "/postas",            list_postas),
        ("POST",   "/postas",            create_posta),
        ("GET",    "/postas/{id}",       get_posta),
        ("DELETE", "/postas/{id}",       delete_posta),
        ("PATCH",  "/postas/{id}/resolver", resolve_posta)
    )
}
