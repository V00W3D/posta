// TYPE: Functional
// ROLE: CRUD de carteles/reportes: expone endpoints REST sobre v_carteles_activos.
// RESPONSIBILITY: Validar entrada, aplicar zona y servir listado, detalle, alta, resolución y baja blanda.
// MAIN OPERATION: routes() — monta /carteles con sus rutas; usa AuthUser y AppError.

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
const SELECT_ACTIVE: &str = "id, author_id, author_username, categoria, titulo, cuerpo, tag, lat, lng, zone, regla_resolucion, resolved, created_at, expires_at FROM v_carteles_activos";
const SELECT_TABLE: &str = "c.id, c.author_id, u.username AS author_username, c2.slug AS categoria, c.titulo, c.cuerpo, c.tag, c.lat, c.lng, c.zone, c.regla_resolucion, c.resolved, c.created_at, c.expires_at FROM carteles c JOIN users u ON u.id = c.author_id JOIN categorias c2 ON c2.id = c.categoria_id";

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct ReportOut {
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
    zone: Option<String>,
    categoria: Option<String>,
}

#[derive(Debug, Deserialize, Validate)]
struct CreateReportRequest {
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

fn validate_geo_and_rule(p: &CreateReportRequest) -> Result<(), AppError> {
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

async fn list_reports(Query(q): Query<ListQuery>) -> Response<Json<Data<Vec<ReportOut>>>> {
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVE);
    let mut with_where = false;
    if let Some(zone) = q.zone {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("zone = ").push_bind(zone);
        with_where = true;
    }
    if let Some(categoria) = q.categoria {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("categoria = ").push_bind(categoria);
    }
    qb.push(" ORDER BY created_at DESC");
    let data: Vec<ReportOut> = qb.build_query_as::<ReportOut>().fetch_all(&*crate::config::pgsql::POOL).await?;
    Ok(Json(Data::new(data)))
}

async fn get_report(Path(id_raw): Path<String>) -> Response<Json<Data<ReportOut>>> {
    let id = parse_uuid(&id_raw)?;
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVE).push(" WHERE id = ").push_bind(id);
    let data = qb.build_query_as::<ReportOut>().fetch_optional(&*crate::config::pgsql::POOL).await?.ok_or(AppError::NotFound)?;
    Ok(Json(Data::new(data)))
}

async fn create_report(
    auth: AuthUser,
    Json(payload): Json<CreateReportRequest>,
) -> Response<(StatusCode, Json<Data<ReportOut>>)> {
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
        _ => return Err(AppError::Validation("lat and lng must both be provided for posts with location".into())),
    };

    let rule = payload.regla_resolucion.as_deref().unwrap_or("expira");
    let new_id: Uuid = scalar!(
        "INSERT INTO carteles (author_id, categoria_id, titulo, cuerpo, tag, foto, lat, lng, zone, regla_resolucion) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id",
        [auth.user_id, categoria_id, payload.titulo, payload.cuerpo, payload.tag, payload.foto, payload.lat, payload.lng, effective_zone, rule]
    )?;

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVE).push(" WHERE id = ").push_bind(new_id);
    let data = qb.build_query_as::<ReportOut>().fetch_optional(&*crate::config::pgsql::POOL).await?
        .ok_or(AppError::NotFound)?;
    Ok((StatusCode::CREATED, Json(Data::new(data))))
}

async fn resolve_report(
    auth: AuthUser,
    Path(id_raw): Path<String>,
) -> Response<Json<Data<ReportOut>>> {
    let id = parse_uuid(&id_raw)?;

    let affected = crate::x!(
        "UPDATE carteles SET resolved = TRUE, resolved_by = $2 WHERE id = $1 AND deleted = FALSE AND expires_at > now()",
        [id, auth.user_id]
    )?;
    if affected == 0 { return Err(AppError::NotFound); }

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_TABLE).push(" WHERE c.id = ").push_bind(id);
    let data = qb.build_query_as::<ReportOut>().fetch_optional(&*crate::config::pgsql::POOL).await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(Data::new(data)))
}

async fn delete_report(
    _auth: AuthUser,
    Path(id_raw): Path<String>,
) -> Response<StatusCode> {
    let id = parse_uuid(&id_raw)?;
    let affected = crate::x!(
        "UPDATE carteles SET deleted_at = now() WHERE id = $1 AND deleted = FALSE AND resolved = FALSE AND expires_at > now()",
        [id]
    )?;
    if affected == 0 { return Err(AppError::NotFound); }
    Ok(StatusCode::NO_CONTENT)
}

pub fn routes() -> axum::Router {
    r!(
        ("GET",    "/carteles",            list_reports),
        ("POST",   "/carteles",            create_report),
        ("GET",    "/carteles/{id}",       get_report),
        ("DELETE", "/carteles/{id}",       delete_report),
        ("PATCH",  "/carteles/{id}/resolver", resolve_report)
    )
}
