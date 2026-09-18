// TYPE: Functional
// ROLE: Cripto de autenticación — passwords y tokens, sin DB.
// RESPONSIBILITY: Hashear/verificar passwords (argon2) y generar/hashear
//                  tokens de sesión (rand + sha256). Funciones puras.
// MAIN OPERATION: hash_password(), verify_password(), generate_token().

use crate::error::AppError;

pub fn hash_password(plain: &str) -> Result<String, AppError> {
    use argon2::PasswordHasher;
    let hash = argon2::Argon2::default()
        .hash_password(plain.as_bytes())
        .map_err(|e| AppError::Validation(format!("no se pudo hashear la password: {e}")))?;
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
