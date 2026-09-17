// TYPE: Functional
// ROLE: Helpers de auth — funciones con nombres del dominio que esconden la ceremonia.
// RESPONSIBILITY: Hash/verificar passwords, generar tokens, resolver IDs comunes.
// MAIN OPERATION: hash_password(), verify_password(), generate_token(), fetch_role_id().

use sqlx::PgPool;

use super::AuthError;

// ── Password ──────────────────────────────────────────────────────

/// Hashea un password con argon2id. Devuelve el hash en formato PHC.
///
/// ```ignore
/// let hash = hash_password("mi_password")?;
/// ```
pub fn hash_password(plain: &str) -> Result<String, AuthError> {
    use argon2::PasswordHasher;

    let hash = argon2::Argon2::default()
        .hash_password(plain.as_bytes())
        .map_err(|e| AuthError::Validation(format!("Error al hashear password: {e}")))?;

    Ok(hash.to_string())
}

/// Verifica un password contra un hash argon2id.
///
/// ```ignore
/// verify_password("mi_password", &hash)?; // Ok si coincide, Err si no
/// ```
pub fn verify_password(plain: &str, hash: &str) -> Result<(), AuthError> {
    use argon2::password_hash::phc::PasswordHash;
    use argon2::PasswordVerifier;

    let parsed = PasswordHash::new(hash).map_err(|_| AuthError::InvalidCredentials)?;

    argon2::Argon2::default()
        .verify_password(plain.as_bytes(), &parsed)
        .map_err(|_| AuthError::InvalidCredentials)
}

// ── Token ─────────────────────────────────────────────────────────

/// Genera un token opaco: (raw para el cliente, hash SHA-256 para la DB).
///
/// ```ignore
/// let (token, token_hash) = generate_token();
/// // token → enviar al cliente
/// // token_hash → guardar en sessions.token_hash
/// ```
pub fn generate_token() -> (String, String) {
    use rand::Rng;
    use sha2::{Sha256, Digest};

    let mut bytes = [0u8; 32];
    rand::thread_rng().fill(&mut bytes);
    let raw = hex::encode(bytes);

    let mut hasher = Sha256::new();
    hasher.update(raw.as_bytes());
    let hash = format!("{:x}", hasher.finalize());

    (raw, hash)
}

// ── Queries comunes ───────────────────────────────────────────────

/// Busca el UUID de un rol por nombre.
///
/// ```ignore
/// let role_id = fetch_role_id(&pool, "user").await?;
/// ```
pub async fn fetch_role_id(pool: &PgPool, name: &str) -> Result<uuid::Uuid, AuthError> {
    sqlx::query_scalar("SELECT id FROM roles WHERE name = $1")
        .bind(name)
        .fetch_one(pool)
        .await
        .map_err(AuthError::from)
}

/// Busca el UUID de un tipo de dispositivo por nombre.
///
/// ```ignore
/// let device_type_id = fetch_device_type_id(&pool, "web").await?;
/// ```
pub async fn fetch_device_type_id(pool: &PgPool, name: &str) -> Result<uuid::Uuid, AuthError> {
    sqlx::query_scalar("SELECT id FROM device_types WHERE name = $1")
        .bind(name)
        .fetch_one(pool)
        .await
        .map_err(AuthError::from)
}

/// Busca el UUID de una nacionalidad por código ISO2.
///
/// ```ignore
/// let nat_id = fetch_nationality_id(&pool, "AR").await?;
/// ```
pub async fn fetch_nationality_id(pool: &PgPool, iso2: &str) -> Result<uuid::Uuid, AuthError> {
    sqlx::query_scalar("SELECT id FROM nationalities WHERE iso2 = $1")
        .bind(iso2)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AuthError::Validation(format!("Nacionalidad '{iso2}' no encontrada")))
}
