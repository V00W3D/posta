// TYPE: Functional
// ROLE: Cripto de autenticación — passwords, tokens y fingerprints, sin DB.
// RESPONSIBILITY: Hashear/verificar passwords (argon2 en spawn_blocking para
//                  no bloquear el runtime), hashear tokens y fabricar
//                  fingerprints SHA-256 hex (64 chars, lo que exige el CHECK).
//                  Los fallos internos van a Internal (nunca filtran detalle).
// MAIN OPERATION: hash_password(), verify_password(), fingerprint().

use crate::utils::error::AppError;

pub async fn hash_password(plain: &str) -> Result<String, AppError> {
    let owned = plain.to_owned();
    tokio::task::spawn_blocking(move || {
        use argon2::PasswordHasher;
        argon2::Argon2::default()
            .hash_password(owned.as_bytes())
            .map(|h| h.to_string())
            .map_err(|e| AppError::internal(format!("argon2 hash: {e}")))
    })
    .await
    .map_err(|e| AppError::internal(format!("argon2 join: {e}")))?
}

pub async fn verify_password(plain: &str, hash: &str) -> Result<(), AppError> {
    let owned_plain = plain.to_owned();
    let owned_hash = hash.to_owned();
    tokio::task::spawn_blocking(move || {
        use argon2::PasswordVerifier;
        use argon2::password_hash::phc::PasswordHash;
        let parsed = PasswordHash::new(&owned_hash).map_err(|_| AppError::Unauthorized)?;
        argon2::Argon2::default()
            .verify_password(owned_plain.as_bytes(), &parsed)
            .map_err(|_| AppError::Unauthorized)
    })
    .await
    .map_err(|_| AppError::Unauthorized)?
}

pub fn hash_token(token: &str) -> String {
    use sha2::{Digest, Sha256};
    hex::encode(Sha256::digest(token.as_bytes()))
}

/// Genera un token y su hash: el crudo viaja al cliente, el hash se guarda.
pub fn generate_token() -> (String, String) {
    use rand::RngExt;
    let mut bytes = [0u8; 32];
    rand::rng().fill(&mut bytes);
    let raw = hex::encode(bytes);
    let hash = hash_token(&raw);
    (raw, hash)
}

/// Fabrica un fingerprint de dispositivo: SHA-256 hex (64 chars, lo que
/// exige el CHECK de devices.fingerprint_hash). Nunca insertes el raw.
pub fn fingerprint(raw: &str) -> String {
    hash_token(raw)
}

/// Hash dummy para logins de emails inexistentes: se verifica contra él
/// para que la ausencia de cuenta no se note por tiempo. Se computa una
/// sola vez (argon2 real); si esto falla, el algoritmo está roto.
pub fn dummy_hash() -> String {
    static DUMMY: std::sync::LazyLock<String> = std::sync::LazyLock::new(|| {
        use argon2::PasswordHasher;
        argon2::Argon2::default()
            .hash_password(b"posta-dummy-account")
            .map(|h| h.to_string())
            .expect("argon2 synchronous hash must work")
    });
    DUMMY.clone()
}
