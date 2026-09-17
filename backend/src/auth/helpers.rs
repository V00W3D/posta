// TYPE: Functional
// ROLE: Helpers de auth — funciones con nombres del dominio.
// RESPONSIBILITY: Hash/verificar passwords, generar tokens, resolver IDs.
// MAIN OPERATION: hash_password(), verify_password(), generate_token(), fetch_*().

use crate::{q_as, error::AppError};

// ── Password ──────────────────────────────────────────────────────

pub fn hash_password(plain: &str) -> Result<String, AppError> {
    use argon2::PasswordHasher;
    let hash = argon2::Argon2::default()
        .hash_password(plain.as_bytes())
        .map_err(|e| AppError::Validation(format!("Error al hashear password: {e}")))?;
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

pub fn generate_token() -> (String, String) {
    use rand::RngExt;
    let mut bytes = [0u8; 32];
    rand::rng().fill(&mut bytes);
    let raw = hex::encode(bytes);

    use sha2::{Sha256, Digest};
    let digest = Sha256::digest(raw.as_bytes());
    let hash = hex::encode(digest);

    (raw, hash)
}

// ── Queries ───────────────────────────────────────────────────────

pub async fn fetch_role_id(name: &str) -> Result<uuid::Uuid, AppError> {
    let rows = q_as!((uuid::Uuid,), "SELECT id FROM roles WHERE name = $1", [name])?;
    rows.into_iter().next().map(|(id,)| id).ok_or(AppError::NotFound)
}

pub async fn fetch_device_type_id(name: &str) -> Result<uuid::Uuid, AppError> {
    let rows = q_as!((uuid::Uuid,), "SELECT id FROM device_types WHERE name = $1", [name])?;
    rows.into_iter().next().map(|(id,)| id).ok_or(AppError::NotFound)
}

pub async fn fetch_nationality_id(iso2: &str) -> Result<uuid::Uuid, AppError> {
    let rows = q_as!((uuid::Uuid,), "SELECT id FROM nationalities WHERE iso2 = $1", [iso2])?;
    rows.into_iter().next().map(|(id,)| id).ok_or(AppError::NotFound)
}
