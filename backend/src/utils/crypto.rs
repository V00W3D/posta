use crate::utils::error::AppError;

// Corre un closure bloqueante en el pool aparte; el join roto viaja como interno.
async fn blocking<T, F>(f: F, join_msg: &'static str) -> Result<T, AppError>
where
    F: FnOnce() -> Result<T, AppError> + Send + 'static,
    T: Send + 'static,
{
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| AppError::internal(format!("{join_msg}: {e}")))?
}

// Constructor compartido de Argon2id con los parámetros por defecto.
fn argon2() -> argon2::Argon2<'static> {
    argon2::Argon2::default()
}

/// Hashea una clave con Argon2id en un hilo aparte para no bloquear el runtime.
///
/// # Errors
///
/// Devuelve `AppError::Internal` si Argon2 falla (el algoritmo está roto).
pub async fn hash_password(plain: &str) -> Result<String, AppError> {
    let owned = plain.to_owned();
    blocking(
        move || {
            use argon2::PasswordHasher;
            argon2()
                .hash_password(owned.as_bytes())
                .map(|h| h.to_string())
                .map_err(|e| AppError::internal(format!("argon2 hash: {e}")))
        },
        "argon2 join",
    )
    .await
}

/// Verifica una clave contra su hash. Cualquier fallo (hash roto o clave
/// distinta) se responde igual: `AppError::Unauthorized`, para no filtrar
/// por tiempo si la cuenta existe o no.
///
/// # Errors
///
/// Devuelve `AppError::Unauthorized` si no coincide o el hash no parsea.
pub async fn verify_password(plain: &str, hash: &str) -> Result<(), AppError> {
    let owned_plain = plain.to_owned();
    let owned_hash = hash.to_owned();
    blocking(
        move || {
            use argon2::PasswordVerifier;
            use argon2::password_hash::phc::PasswordHash;
            let parsed = PasswordHash::new(&owned_hash).map_err(|_| AppError::Unauthorized)?;
            argon2()
                .verify_password(owned_plain.as_bytes(), &parsed)
                .map_err(|_| AppError::Unauthorized)
        },
        "argon2 join",
    )
    .await
    .map_err(|_| AppError::Unauthorized)
}

/// SHA-256 en hex de un texto. Se usa para guardar huellas y tokens sin
/// guardar nunca el valor crudo.
pub fn hash_token(token: &str) -> String {
    use sha2::{Digest, Sha256};
    hex::encode(Sha256::digest(token.as_bytes()))
}

/// Compara dos huellas en tiempo constante: recorre todos los bytes y
/// acumula diferencias sin cortocircuito, para no filtrar por tiempo
/// cuántos caracteres coinciden. Distinta longitud también es `false`.
pub fn ct_eq(a: &str, b: &str) -> bool {
    let (x, y) = (a.as_bytes(), b.as_bytes());
    if x.len() != y.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for i in 0..x.len() {
        diff |= x[i] ^ y[i];
    }
    diff == 0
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

/// Hash dummy para logins de emails inexistentes: se verifica contra él
/// para que la ausencia de cuenta no se note por tiempo. Se computa una
/// sola vez (argon2 real); si Argon2 falla se usa un hash constante válido
/// en vez de panicar el worker (el timing se iguala igual).
pub fn dummy_hash() -> String {
    static DUMMY: std::sync::LazyLock<String> = std::sync::LazyLock::new(|| {
        use argon2::PasswordHasher;
        argon2()
            .hash_password(b"posta-dummy-account")
            .map(|h| h.to_string())
            .unwrap_or_else(|_| {
                "$argon2id$v=19$m=19456,t=2,p=1$cG9zdGEtZHVtbXktc2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA".to_string()
            })
    });
    DUMMY.clone()
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn compara_huellas_sin_cortocircuito() {
        let h = hash_token("123456");
        assert!(ct_eq(&h, &hash_token("123456")));
        assert!(!ct_eq(&h, &hash_token("123457")));
        assert!(!ct_eq(&h, "corto"));
    }
}
