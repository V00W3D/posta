// TYPE: Functional
// ROLE: CRUD de carteles: expone los endpoints REST sobre v_carteles_activos (paso 3 del MVP).
// RESPONSIBILITY: Validar entrada, aplicar reglas del cartel —incluida la zona efectiva verificada contra geo::zona_de_punto— y servir listado, detalle, alta, resolución y baja blanda.
// MAIN OPERATION: router() — monta /carteles con sus rutas; cada handler falla con error JSON uniforme si la DB no responde.

use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, patch},
};
use chrono::{DateTime, Utc};
use serde::Deserialize;
use serde_json::json;
use sqlx::postgres::PgRow;
use sqlx::{PgPool, QueryBuilder, Row};
use uuid::Uuid;

use crate::AppState;

/// Reglas de resolución permitidas (CHECK de la tabla carteles).
const REGLAS_RESOLUCION: [&str; 3] = ["consenso", "claim", "expira"];

/// Columnas de la vista activa; se reutilizan en listado, detalle y alta.
/// La vista expone `categoria` (SLUG del catálogo) + metadata de presentación.
const SELECT_ACTIVO: &str = "id, author_id, author_username, categoria, titulo, cuerpo, tag, lat, lng, zone, regla_resolucion, resolved, created_at, expires_at FROM v_carteles_activos";

/// Mismas columnas pero desde tabla + join usuarios + join catálogo, para
/// resolver (la vista excluye resueltos). `categoria` = slug de categorias.
const SELECT_TABLA: &str = "c.id, c.author_id, u.username AS author_username, c2.slug AS categoria, c.titulo, c.cuerpo, c.tag, c.lat, c.lng, c.zone, c.regla_resolucion, c.resolved, c.created_at, c.expires_at FROM carteles c JOIN users u ON u.id = c.author_id JOIN categorias c2 ON c2.id = c.categoria_id";

/// Cartel tal como lo expone la API (mapeo runtime de v_carteles_activos).
#[derive(Debug, Clone, serde::Serialize)]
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

/// FromRow manual (sin macro): mapea tanto la vista como el join tabla-usuario.
impl<'r> sqlx::FromRow<'r, PgRow> for CartelOut {
    fn from_row(row: &'r PgRow) -> Result<Self, sqlx::Error> {
        Ok(CartelOut {
            id: row.try_get("id")?,
            author_id: row.try_get("author_id")?,
            author_username: row.try_get("author_username")?,
            categoria: row.try_get("categoria")?,
            titulo: row.try_get("titulo")?,
            cuerpo: row.try_get("cuerpo")?,
            tag: row.try_get("tag")?,
            lat: row.try_get("lat")?,
            lng: row.try_get("lng")?,
            zone: row.try_get("zone")?,
            regla_resolucion: row.try_get("regla_resolucion")?,
            resolved: row.try_get("resolved")?,
            created_at: row.try_get("created_at")?,
            expires_at: row.try_get("expires_at")?,
        })
    }
}

/// Query params admitidos en GET /carteles.
#[derive(Debug, Deserialize)]
struct ListQuery {
    zone: Option<String>,
    categoria: Option<String>,
}

/// Cuerpo de POST /carteles. `cuerpo` por defecto '' si no llega.
/// `categoria` es el SLUG del catálogo (ej. "venta_oferta"), no el label.
#[derive(Debug, Deserialize)]
struct CreateCartelRequest {
    categoria: String,
    titulo: String,
    #[serde(default)]
    cuerpo: String,
    tag: Option<String>,
    foto: Option<String>,
    lat: Option<f64>,
    lng: Option<f64>,
    zone: Option<String>,
    regla_resolucion: Option<String>,
}

/// Error uniforme de la API: code + message, mapeado a HTTP según la clase.
#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("{0}")]
    Validation(String),
    #[error("{0}")]
    InvalidAuthor(String),
    #[error("Cartel no encontrado o inactivo")]
    NotFound,
    #[error("Error interno de base de datos: {0}")]
    Database(#[from] sqlx::Error),
    #[error("{0}")]
    Internal(&'static str),
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, code, message) = match self {
            ApiError::Validation(msg) => (StatusCode::BAD_REQUEST, "VALIDATION", msg),
            ApiError::InvalidAuthor(msg) => (StatusCode::BAD_REQUEST, "INVALID_AUTHOR", msg),
            ApiError::NotFound => (
                StatusCode::NOT_FOUND,
                "NOT_FOUND",
                "Cartel no encontrado o inactivo".to_string(),
            ),
            ApiError::Database(err) => {
                tracing::error!("Error de base de datos: {err}");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "INTERNAL",
                    "Error interno del servidor".to_string(),
                )
            }
            ApiError::Internal(msg) => {
                tracing::error!("Estado interno inesperado: {msg}");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "INTERNAL",
                    "Error interno del servidor".to_string(),
                )
            }
        };
        (
            status,
            Json(json!({ "error": { "code": code, "message": message } })),
        )
            .into_response()
    }
}

/// Razones por las que el id de path no se considera un UUID válido (400, no 404).
fn parse_uuid(raw: &str) -> Result<Uuid, ApiError> {
    Uuid::parse_str(raw).map_err(|_| ApiError::Validation("El id debe ser un UUID válido".into()))
}

/// Identidad temporal: extrae el autor del header X-Dev-User.
/// Punto único de reemplazo cuando exista auth real (token de sesión).
pub(crate) fn dev_author(headers: &HeaderMap) -> Result<Uuid, ApiError> {
    let raw = headers.get("x-dev-user").ok_or_else(|| {
        ApiError::Validation("Header X-Dev-User requerido (debe ser un UUID de usuario)".into())
    })?;
    let value = raw
        .to_str()
        .map_err(|_| ApiError::Validation("Header X-Dev-User debe ser un UUID válido".into()))?;
    Uuid::parse_str(value)
        .map_err(|_| ApiError::Validation("Header X-Dev-User debe ser un UUID válido".into()))
}

/// Verifica que el autor del header exista en users (evita violación de FK).
async fn author_existe(pool: &PgPool, id: Uuid) -> Result<(), ApiError> {
    let existe: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM users WHERE id = $1)")
        .bind(id)
        .fetch_one(pool)
        .await?;
    if existe {
        Ok(())
    } else {
        Err(ApiError::InvalidAuthor(
            "El usuario del header X-Dev-User no existe en users".into(),
        ))
    }
}

/// Valida el payload de alta contra las reglas del dominio (400 VALIDATION).
/// La categoría NO se valida acá: se resuelve contra el catálogo en la DB
/// dentro de create_cartel (única fuente de verdad del dominio).
fn validar_create(p: &CreateCartelRequest) -> Result<(), ApiError> {
    let titulo_len = p.titulo.chars().count();
    if !(3..=120).contains(&titulo_len) {
        return Err(ApiError::Validation(
            "titulo debe tener entre 3 y 120 caracteres".into(),
        ));
    }
    if p.cuerpo.chars().count() > 2000 {
        return Err(ApiError::Validation(
            "cuerpo no puede superar 2000 caracteres".into(),
        ));
    }
    if let Some(regla) = &p.regla_resolucion
        && !REGLAS_RESOLUCION.contains(&regla.as_str())
    {
        return Err(ApiError::Validation(
            "regla_resolucion debe ser una de: consenso, claim, expira".into(),
        ));
    }
    if let Some(lat) = p.lat
        && (!lat.is_finite() || !(-90.0..=90.0).contains(&lat))
    {
        return Err(ApiError::Validation("lat debe estar entre -90 y 90".into()));
    }
    if let Some(lng) = p.lng
        && (!lng.is_finite() || !(-180.0..=180.0).contains(&lng))
    {
        return Err(ApiError::Validation(
            "lng debe estar entre -180 y 180".into(),
        ));
    }
    Ok(())
}

/// GET /carteles — listado de activos, opcionalmente filtrado por zone/categoria exactos, DESC por created_at.
async fn list_carteles(
    State(state): State<AppState>,
    Query(q): Query<ListQuery>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVO);
    let mut with_where = false;
    if let Some(zone) = q.zone {
        qb.push(if with_where { " AND " } else { " WHERE " })
            .push("zone = ")
            .push_bind(zone);
        with_where = true;
    }
    if let Some(categoria) = q.categoria {
        qb.push(if with_where { " AND " } else { " WHERE " })
            .push("categoria = ")
            .push_bind(categoria);
    }
    qb.push(" ORDER BY created_at DESC");

    let carteles: Vec<CartelOut> = qb
        .build_query_as::<CartelOut>()
        .fetch_all(&state.pool)
        .await?;
    Ok(Json(json!({ "data": carteles })))
}

/// GET /carteles/:id — detalle de un cartel activo; 404 si no existe o está inactivo.
async fn get_cartel(
    State(state): State<AppState>,
    Path(id_raw): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let id = parse_uuid(&id_raw)?;
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVO).push(" WHERE id = ").push_bind(id);
    let cartel = qb
        .build_query_as::<CartelOut>()
        .fetch_optional(&state.pool)
        .await?
        .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({ "data": cartel })))
}

/// POST /carteles — alta con validación de payload y autor obligatorio del header.
async fn create_cartel(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<CreateCartelRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), ApiError> {
    let author_id = dev_author(&headers)?;
    author_existe(&state.pool, author_id).await?;
    validar_create(&payload)?;

    // Categoría: única fuente de verdad es el catálogo activo en la DB.
    // El payload manda el slug (contrato estable); se resuelve el id, o 400.
    let categoria_id: Uuid =
        sqlx::query_scalar("SELECT id FROM categorias WHERE slug = $1 AND active = TRUE")
            .bind(&payload.categoria)
            .fetch_optional(&state.pool)
            .await?
            .ok_or_else(|| {
                ApiError::Validation(format!(
                    "categoria '{}' no existe en el catálogo activo",
                    payload.categoria
                ))
            })?;

    // Zona efectiva: la cartelera es hiperlocal. Con ubicación completa el
    // punto DEBE caer en una zona publicada; si el usuario no mandó zone se
    // asigna el nombre de la zona que contiene el punto. Punto fuera de toda
    // zona → 400 y NO se inserta.
    let zone_efectiva: Option<String> = match (payload.lat, payload.lng) {
        (Some(lat), Some(lng)) => {
            let zonas = crate::geo::cargar_zones(&state.pool).await?;
            match crate::geo::zona_de_punto(&zonas, lat, lng) {
                Some(zona) => payload
                    .zone
                    .as_deref()
                    .filter(|z| !z.trim().is_empty())
                    .map(|z| z.to_string())
                    .or(Some(zona.name.clone())),
                None => return Err(ApiError::Validation(
                    "La ubicación está fuera del área verificada de Posta (San Miguel de Tucumán)"
                        .into(),
                )),
            }
        }
        // Sin ubicación: comportamiento histórico (zone tal como venga).
        (None, None) => payload.zone.clone(),
        // Ubicación incompleta: no hay punto que verificar contra zonas;
        // se rechaza para que la regla hiperlocal no tenga puerta lateral.
        _ => {
            return Err(ApiError::Validation(
                "lat y lng deben enviarse juntos para publicar con ubicación".into(),
            ));
        }
    };

    let regla = payload.regla_resolucion.as_deref().unwrap_or("expira");
    let nuevo_id: Uuid = sqlx::query_scalar(
        "INSERT INTO carteles
            (author_id, categoria_id, titulo, cuerpo, tag, foto, lat, lng, zone, regla_resolucion)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id",
    )
    .bind(author_id)
    .bind(categoria_id)
    .bind(&payload.titulo)
    .bind(&payload.cuerpo)
    .bind(&payload.tag)
    .bind(&payload.foto)
    .bind(payload.lat)
    .bind(payload.lng)
    .bind(&zone_efectiva)
    .bind(regla)
    .fetch_one(&state.pool)
    .await?;

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVO)
        .push(" WHERE id = ")
        .push_bind(nuevo_id);
    let cartel = qb
        .build_query_as::<CartelOut>()
        .fetch_optional(&state.pool)
        .await?
        .ok_or(ApiError::Internal(
            "El cartel recién creado no aparece en la vista activa",
        ))?;
    Ok((StatusCode::CREATED, Json(json!({ "data": cartel }))))
}

/// PATCH /carteles/:id/resolver — marca resolved=true con resolved_by del header.
/// Idempotente: ya resuelto → 200 igual; 404 solo si no existe, borrado o vencido.
async fn resolve_cartel(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id_raw): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let id = parse_uuid(&id_raw)?;
    let author_id = dev_author(&headers)?;
    author_existe(&state.pool, author_id).await?;

    // UPDATE sin condición resolved=FALSE: un cartel ya resuelto sigue matcheando y
    // devuelve 200 (idempotencia); borrado/vencido/inexistente → 0 filas → 404.
    // UPDATE y SELECT van separados: en un CTE data-modifying PostgreSQL no
    // permite ver los cambios del UPDATE desde el mismo snapshot del SELECT.
    let affected = sqlx::query(
        "UPDATE carteles SET resolved = TRUE, resolved_by = $2
         WHERE id = $1 AND deleted = FALSE AND expires_at > now()",
    )
    .bind(id)
    .bind(author_id)
    .execute(&state.pool)
    .await?
    .rows_affected();
    if affected == 0 {
        return Err(ApiError::NotFound);
    }

    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_TABLA).push(" WHERE c.id = ").push_bind(id);
    let cartel = qb
        .build_query_as::<CartelOut>()
        .fetch_optional(&state.pool)
        .await?
        .ok_or(ApiError::Internal("El cartel resuelto no se pudo releer"))?;
    Ok(Json(json!({ "data": cartel })))
}

/// DELETE /carteles/:id — baja blanda (`UPDATE deleted_at`, trigger sincroniza deleted).
/// 404 genérico si no existe o ya está inactivo, sin exponer el borrado.
async fn delete_cartel(
    State(state): State<AppState>,
    Path(id_raw): Path<String>,
) -> Result<StatusCode, ApiError> {
    let id = parse_uuid(&id_raw)?;
    let affected = sqlx::query(
        "UPDATE carteles SET deleted_at = now()
         WHERE id = $1 AND deleted = FALSE AND resolved = FALSE AND expires_at > now()",
    )
    .bind(id)
    .execute(&state.pool)
    .await?
    .rows_affected();
    if affected == 0 {
        return Err(ApiError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}

/// Router del módulo: monta el CRUD de carteles sobre el estado compartido.
pub fn router() -> Router<AppState> {
    Router::new()
        .route("/carteles", get(list_carteles).post(create_cartel))
        .route("/carteles/{id}", get(get_cartel).delete(delete_cartel))
        .route("/carteles/{id}/resolver", patch(resolve_cartel))
}
