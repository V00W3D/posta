// TYPE: Functional
// ROLE: CRUD de carteles: expone endpoints REST sobre v_carteles_activos.
// RESPONSIBILITY: Validar entrada, aplicar zona y servir listado, detalle, alta, resolución y baja blanda.
// MAIN OPERATION: rutas() — monta /carteles con sus rutas; usa AuthUser y AppError.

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
use crate::utils::validar::validar;

const REGLAS_RESOLUCION: [&str; 3] = ["consenso", "claim", "expira"];
const SELECT_ACTIVO: &str = "id, author_id, author_username, categoria, titulo, cuerpo, tag, lat, lng, zone, regla_resolucion, resolved, created_at, expires_at FROM v_carteles_activos";
const SELECT_TABLA: &str = "c.id, c.author_id, u.username AS author_username, c2.slug AS categoria, c.titulo, c.cuerpo, c.tag, c.lat, c.lng, c.zone, c.regla_resolucion, c.resolved, c.created_at, c.expires_at FROM carteles c JOIN users u ON u.id = c.author_id JOIN categorias c2 ON c2.id = c.categoria_id";

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct CartelOut {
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
struct CreateCartelRequest {
    categoria: String,
    #[validate(length(min = 3, max = 120, message = "titulo debe tener entre 3 y 120 caracteres"))]
    titulo: String,
    #[serde(default)]
    #[validate(length(max = 2000, message = "cuerpo no puede superar 2000 caracteres"))]
    cuerpo: String,
    tag: Option<String>,
    foto: Option<String>,
    lat: Option<f64>,
    lng: Option<f64>,
    zone: Option<String>,
    regla_resolucion: Option<String>,
}

fn parse_uuid(raw: &str) -> Result<Uuid, AppError> {
    Uuid::parse_str(raw).map_err(|_| AppError::Validation("El id debe ser un UUID válido".into()))
}

fn validar_geo_y_regla(p: &CreateCartelRequest) -> Result<(), AppError> {
    if let Some(regla) = &p.regla_resolucion && !REGLAS_RESOLUCION.contains(&regla.as_str()) {
        return Err(AppError::Validation("regla_resolucion debe ser una de: consenso, claim, expira".into()));
    }
    if let Some(lat) = p.lat && (!lat.is_finite() || !(-90.0..=90.0).contains(&lat)) {
        return Err(AppError::Validation("lat debe estar entre -90 y 90".into()));
    }
    if let Some(lng) = p.lng && (!lng.is_finite() || !(-180.0..=180.0).contains(&lng)) {
        return Err(AppError::Validation("lng debe estar entre -180 y 180".into()));
    }
    Ok(())
}

async fn list_carteles(Query(q): Query<ListQuery>) -> Response<Json<Data<Vec<CartelOut>>>> {
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVO);
    let mut with_where = false;
    if let Some(zone) = q.zone {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("zone = ").push_bind(zone);
        with_where = true;
    }
    if let Some(categoria) = q.categoria {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("categoria = ").push_bind(categoria);
    }
    qb.push(" ORDER BY created_at DESC");
    let data: Vec<CartelOut> = qb.build_query_as::<CartelOut>().fetch_all(&*crate::utils::db::POOL).await?;
    Ok(Json(Data::new(data)))
}

async fn get_cartel(Path(id_raw): Path<String>) -> Response<Json<Data<CartelOut>>> {
    let id = parse_uuid(&id_raw)?;
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVO).push(" WHERE id = ").push_bind(id);
    let data = qb.build_query_as::<CartelOut>().fetch_optional(&*crate::utils::db::POOL).await?.ok_or(AppError::NotFound)?;
    Ok(Json(Data::new(data)))
}

async fn create_cartel(
    auth: AuthUser,
    Json(payload): Json<CreateCartelRequest>,
) -> Response<(StatusCode, Json<Data<CartelOut>>)> {
    validar(&payload)?;
    validar_geo_y_regla(&payload)?;

    let categoria_id: Uuid = scalar!(
        "SELECT id FROM categorias WHERE slug = $1 AND active = TRUE",
        [&payload.categoria]
    ).map_err(|e| match e {
        AppError::NotFound => AppError::Validation(format!("categoria '{}' no existe en el catálogo activo", payload.categoria)),
        other => other,
    })?;

    let zone_efectiva: Option<String> = match (payload.lat, payload.lng) {
        (Some(lat), Some(lng)) => {
            let zonas = crate::geo::cargar_zones(&crate::utils::db::POOL).await?;
            match crate::geo::zona_de_punto(&zonas, lat, lng) {
                Some(zona) => payload.zone.as_deref().filter(|z| !z.trim().is_empty()).map(|z| z.to_string()).or(Some(zona.name.clone())),
                None => return Err(AppError::Validation("La ubicación está fuera del área verificada de Posta (San Miguel de Tucumán)".into())),
            }
        }
        (None, None) => payload.zone.clone(),
        _ => return Err(AppError::Validation("lat y lng deben enviarse juntos para publicar con ubicación".into())),
    };

    let regla = payload.regla_resolucion.as_deref().unwrap_or("expira");
    let nuevo_id: Uuid = scalar!(
        "INSERT INTO carteles (author_id, categoria_id, titulo, cuerpo, tag, foto, lat, lng, zone, regla_resolucion) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id",
        [auth.user_id, categoria_id, payload.titulo, payload.cuerpo, payload.tag, payload.foto, payload.lat, payload.lng, zone_efectiva, regla]
    )?;

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVO).push(" WHERE id = ").push_bind(nuevo_id);
    let data = qb.build_query_as::<CartelOut>().fetch_optional(&*crate::utils::db::POOL).await?
        .ok_or(AppError::NotFound)?;
    Ok((StatusCode::CREATED, Json(Data::new(data))))
}

async fn resolve_cartel(
    auth: AuthUser,
    Path(id_raw): Path<String>,
) -> Response<Json<Data<CartelOut>>> {
    let id = parse_uuid(&id_raw)?;

    let affected = crate::x!(
        "UPDATE carteles SET resolved = TRUE, resolved_by = $2 WHERE id = $1 AND deleted = FALSE AND expires_at > now()",
        [id, auth.user_id]
    )?;
    if affected == 0 { return Err(AppError::NotFound); }

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_TABLA).push(" WHERE c.id = ").push_bind(id);
    let data = qb.build_query_as::<CartelOut>().fetch_optional(&*crate::utils::db::POOL).await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(Data::new(data)))
}

async fn delete_cartel(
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

pub fn rutas() -> axum::Router {
    r!(
        ("GET",    "/carteles",            list_carteles),
        ("POST",   "/carteles",            create_cartel),
        ("GET",    "/carteles/{id}",       get_cartel),
        ("DELETE", "/carteles/{id}",       delete_cartel),
        ("PATCH",  "/carteles/{id}/resolver", resolve_cartel)
    )
}
