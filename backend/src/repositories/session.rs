// TYPE: Functional
// ROLE: Persistencia de sesión — roles, devices y sesiones.
// RESPONSIBILITY: Resolver IDs de catálogos chicos, registrar devices
//                  y crear sesiones. Todo lo que login/register necesitan
//                  y no es endpoint.
// MAIN OPERATION: fetch_*(), upsert_device(), create_session().

use crate::crypto::{fingerprint, generate_token};
use crate::db::Db;
use crate::error::AppError;

pub async fn fetch_role_id(name: &str) -> Result<uuid::Uuid, AppError> {
    Db::col("SELECT id FROM roles WHERE name = $1").bind(name).one().await
}

pub async fn fetch_device_type_id(name: &str) -> Result<uuid::Uuid, AppError> {
    Db::col("SELECT id FROM device_types WHERE name = $1").bind(name).one().await
}

pub async fn fetch_nationality_id(iso2: &str) -> Result<uuid::Uuid, AppError> {
    Db::col("SELECT id FROM nationalities WHERE iso2 = $1").bind(iso2).one().await
}

pub async fn upsert_device(raw: &str, device_type: uuid::Uuid, user_agent: &Option<String>) -> Result<uuid::Uuid, AppError> {
    // El raw nunca se guarda: el CHECK exige SHA-256 hex (64).
    let fp = fingerprint(raw);
    let existing: Option<uuid::Uuid> = Db::col("SELECT id FROM devices WHERE fingerprint_hash = $1")
        .bind(&fp)
        .maybe()
        .await?;
    match existing {
        Some(id) => {
            Db::sql("UPDATE devices SET last_seen_at = now(), last_user_agent = $2 WHERE id = $1")
                .bind(id)
                .bind(user_agent)
                .exec()
                .await?;
            Ok(id)
        }
        None => {
            Db::col("INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, $3) RETURNING id")
                .bind(device_type)
                .bind(&fp)
                .bind(user_agent)
                .one()
                .await
        }
    }
}

pub async fn create_session(user_id: uuid::Uuid, device_id: uuid::Uuid, days: i32) -> Result<String, AppError> {
    let (token, token_hash) = generate_token();
    let interval = format!("{days} days");
    Db::sql("INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + $4::interval)")
        .bind(user_id)
        .bind(device_id)
        .bind(token_hash)
        .bind(interval)
        .exec()
        .await?;
    Ok(token)
}
