// TYPE: Functional
// ROLE: Handler "publicar posta" — alta manual (sin IA), 201.
// RESPONSIBILITY: Solo negocio con helpers con nombre: validar geo,
//                  resolver categoría y zona, insertar y releer.
//                  Cumple contracts/write_postas.rs.
// MAIN OPERATION: AuthContract impl (call).

use uuid::Uuid;

use crate::contracts::write_postas::{CreatePosta, CreatePostaInput};
use crate::db::{Db, POOL};
use crate::error::AppError;
use crate::http::AuthContract;
use crate::http::auth::AuthUser;
use crate::repositories::{PostaOut, SELECT_ACTIVE, read_posta};

pub const RESOLUTION_RULES: [&str; 3] = ["consenso", "claim", "expira"];

impl AuthContract for CreatePosta {
    type I = CreatePostaInput;
    type O = PostaOut;
    const STATUS: u16 = 201;

    async fn call(auth: AuthUser, payload: CreatePostaInput) -> Result<PostaOut, AppError> {
        validate_geo(&payload)?;
        let categoria_id = fetch_categoria_id(&payload.categoria).await?;
        let effective_zone = resolve_zone(payload.lat, payload.lng, payload.zone.clone()).await?;

        let rule = payload.regla_resolucion.as_deref().unwrap_or("expira");
        let new_id: Uuid = Db::col(
            "INSERT INTO postas (author_id, categoria_id, titulo, cuerpo, tag, foto, lat, lng, zone, regla_resolucion) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id",
        )
        .bind(auth.user_id)
        .bind(categoria_id)
        .bind(payload.titulo)
        .bind(payload.cuerpo)
        .bind(payload.tag)
        .bind(payload.foto)
        .bind(payload.lat)
        .bind(payload.lng)
        .bind(effective_zone)
        .bind(rule)
        .one()
        .await?;

        read_posta(new_id, SELECT_ACTIVE, "id").await
    }
}

fn validate_geo(p: &CreatePostaInput) -> Result<(), AppError> {
    if let Some(rule) = &p.regla_resolucion && !RESOLUTION_RULES.contains(&rule.as_str()) {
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

/// Resuelve el id de una categoría por slug o 400 si no está en el catálogo.
async fn fetch_categoria_id(slug: &str) -> Result<Uuid, AppError> {
    Db::col("SELECT id FROM categorias WHERE slug = $1 AND active = TRUE")
        .bind(slug)
        .one()
        .await
        .map_err(|e| match e {
            AppError::NotFound => {
                AppError::Validation(format!("la categoría '{slug}' no existe en el catálogo activo"))
            }
            other => other,
        })
}

/// Zona efectiva: con punto la verifica contra el catálogo, sin punto
/// respeta la manual, a medio punto rechaza.
async fn resolve_zone(
    lat: Option<f64>,
    lng: Option<f64>,
    zone: Option<String>,
) -> Result<Option<String>, AppError> {
    use crate::repositories::{load_zones, zone_for_point};

    match (lat, lng) {
        (Some(lat), Some(lng)) => {
            let zones = load_zones(&POOL).await?;
            match zone_for_point(&zones, lat, lng) {
                Some(found) => Ok(zone
                    .as_deref()
                    .filter(|z| !z.trim().is_empty())
                    .map(|z| z.to_string())
                    .or(Some(found.name.clone()))),
                None => Err(AppError::Validation(
                    "la ubicación está fuera del área verificada de Posta (San Miguel de Tucumán)".into(),
                )),
            }
        }
        (None, None) => Ok(zone),
        _ => Err(AppError::Validation(
            "lat y lng deben enviarse juntos para publicar con ubicación".into(),
        )),
    }
}
