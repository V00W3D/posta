// TYPE: Functional
// ROLE: Helpers de autenticación.
// RESPONSIBILITY: Hash/verificar passwords, generar tokens, resolver IDs, sesiones.
// MAIN OPERATION: hash_password(), verify_password(), generate_token(), fetch_*(), upsert_device(), create_session().

use crate::utils::error::AppError;

// ── Password ──────────────────────────────────────────────────────

pub fn hash_password(plain: &str) -> Result<String, AppError> {
    use argon2::PasswordHasher;
    let hash = argon2::Argon2::default()
        .hash_password(plain.as_bytes())
        .map_err(|e| AppError::Validation(format!("Failed to hash password: {e}")))?;
    Ok(hash.to_string())
}

pub fn verify_password(plain: &str, hash: &str) -> Result<(), AppError> {
    use argon2::password_hash::phc::PasswordHash;
    use argon2::PasswordVerifier;
    let parsed = PasswordHash::new(hash).map_err(|_| AppError::Unauthorized)?;
    argon2::Argon2::default()
        .verify_password(plain.as_bytes(), &parsed)
        .map_err(|_| AppError::Unauthorized)
}

// ── Token ─────────────────────────────────────────────────────────

pub fn hash_token(token: &str) -> String {
    use sha2::{Digest, Sha256};
    hex::encode(Sha256::digest(token.as_bytes()))
}

pub fn generate_token() -> (String, String) {
    use rand::RngExt;
    let mut bytes = [0u8; 32];
    rand::rng().fill(&mut bytes);
    let raw = hex::encode(bytes);
    let hash = hash_token(&raw);
    (raw, hash)
}

// ── Queries / Dominio ─────────────────────────────────────────────

pub async fn fetch_role_id(name: &str) -> Result<uuid::Uuid, AppError> {
    scalar!("SELECT id FROM roles WHERE name = $1", [name])
}

pub async fn fetch_device_type_id(name: &str) -> Result<uuid::Uuid, AppError> {
    scalar!("SELECT id FROM device_types WHERE name = $1", [name])
}

pub async fn fetch_nationality_id(iso2: &str) -> Result<uuid::Uuid, AppError> {
    scalar!("SELECT id FROM nationalities WHERE iso2 = $1", [iso2])
}

pub async fn upsert_device(fingerprint: &str, device_type: uuid::Uuid, user_agent: &Option<String>) -> Result<uuid::Uuid, AppError> {
    use sqlx::Row;
    let existing = opt!("SELECT id FROM devices WHERE fingerprint_hash = $1", [fingerprint])?;
    match existing {
        Some(r) => {
            let id: uuid::Uuid = r.get("id");
            x!("UPDATE devices SET last_seen_at = now(), last_user_agent = $2 WHERE id = $1", [id, user_agent])?;
            Ok(id)
        }
        None => {
            scalar!(
                "INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, $3) RETURNING id",
                [device_type, fingerprint, user_agent]
            )
        }
    }
}

pub async fn create_session(user_id: uuid::Uuid, device_id: uuid::Uuid, days: i32) -> Result<String, AppError> {
    let (token, token_hash) = generate_token();
    let interval = format!("{days} days");
    x!(
        "INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + $4::interval)",
        [user_id, device_id, token_hash, interval]
    )?;
    Ok(token)
}
