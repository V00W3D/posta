//! Service de verificación parametrizado por canal: genera un código de
//! 6 dígitos, lo guarda hasheado en `user_tokens` (15 min) y lo "envía" por el
//! canal dado. No hay SMTP ni SMS real: los canales `EmailChannel` y
//! `SmsChannel` solo lo registran con `tracing::info` (a propósito para el
//! TFI: el tribunal ve el código en el log y no se inventa infraestructura).

use rand::RngExt;
use uuid::Uuid;

use crate::utils::crypto::hash_token;
use crate::utils::db;
use crate::utils::error::AppError;

use crate::modules::auth::contracts::verify::{
    ConfirmInput, ConfirmOutput, RequestInput, RequestOutput,
};

/// Minutos de vigencia del código (ventana corta, no input del cliente).
pub const EXPIRY_MINUTES: i32 = 15;
/// Segundos de vigencia, para la salida (`15 * 60`).
pub const EXPIRY_SECS: i64 = 900;

/// Canal de envío del código: cada uno sabe su `kind` en `user_tokens` y cómo
/// entregar. Los de mentira loguean el código (sin SMTP/SMS real en el TFI).
pub trait Sender {
    /// `kind` en `user_tokens` (`email_verification` o `phone_verification`).
    fn kind() -> &'static str;
    /// Columna de `users` que se marca al confirmar (`vemail` o `vphone`).
    fn verified_column() -> &'static str;
    /// Entrega el código al destino (de mentira: log).
    fn send(dest: &str, code: &str);
}

/// Canal de email de mentira: loguea en vez de mandar SMTP (no hay servidor real).
pub struct EmailChannel;

/// Canal de SMS de mentira: loguea en vez de mandar SMS (no hay proveedor real).
pub struct SmsChannel;

impl Sender for EmailChannel {
    fn kind() -> &'static str {
        "email_verification"
    }
    fn verified_column() -> &'static str {
        "vemail"
    }
    fn send(dest: &str, code: &str) {
        tracing::info!(canal = "email", destino = %dest, codigo = %code, "código de verificación (sin SMTP real)");
    }
}

impl Sender for SmsChannel {
    fn kind() -> &'static str {
        "phone_verification"
    }
    fn verified_column() -> &'static str {
        "vphone"
    }
    fn send(dest: &str, code: &str) {
        tracing::info!(canal = "sms", destino = %dest, codigo = %code, "código de verificación (sin SMS real)");
    }
}

/// Genera un código de 6 dígitos (100000 a 999999, nunca con cero inicial).
fn new_code() -> String {
    rand::rng().random_range(100_000..1_000_000).to_string()
}

/// Pide un código para el destino dado: lo guarda hasheado y lo envía por el canal.
/// Falla con 400 si el destino es inválido para el canal.
pub async fn request<C: Sender>(user_id: Uuid, input: RequestInput) -> Result<RequestOutput, AppError> {
    let dest = if C::kind() == "email_verification" {
        let v = input.value.trim().to_lowercase();
        if !v.contains('@') || !v.contains('.') {
            return Err(AppError::Validation("dirección inválida".to_string()));
        }
        v
    } else {
        let v = input.value.trim().to_string();
        if v.len() < 6 {
            return Err(AppError::Validation("el teléfono es muy corto".to_string()));
        }
        v
    };
    let code = new_code();
    let hash = hash_token(&code);
    db::execute(
        "DELETE FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL",
        &[&user_id, &C::kind()],
    )
    .await?;
    db::execute(
        "INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1, $2, $3, $4, NOW() + ($5::INTEGER * INTERVAL '1 minute'))",
        &[&user_id, &C::kind(), &hash, &dest, &EXPIRY_MINUTES],
    )
    .await?;
    C::send(&dest, &code);
    Ok(RequestOutput {
        expires_in_secs: EXPIRY_SECS,
    })
}

/// Confirma el código: lo compara por hash, marca el token usado y el destino
/// como verificado en `users`. Falla con 401 si el código no coincide o venció.
pub async fn confirm<C: Sender>(user_id: Uuid, input: ConfirmInput) -> Result<ConfirmOutput, AppError> {
    let hash = hash_token(input.code.trim());
    let row = db::query_opt(
        "SELECT id, token_hash, payload FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL AND expires_at > now()",
        &[&user_id, &C::kind()],
    )
    .await?;
    let row = db::req(row, || AppError::Unauthorized)?;
    let pending_hash: String = row
        .try_get("token_hash")
        .map_err(|e| AppError::internal(e.to_string()))?;
    // Comparación directa de hashes: si no coincide, no se dice si venció o erró.
    if pending_hash != hash {
        return Err(AppError::Unauthorized);
    }
    let token_id: Uuid = row
        .try_get("id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let payload: Option<String> = row
        .try_get("payload")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let dest = payload.unwrap_or_default();
    db::execute("UPDATE user_tokens SET used_at = now() WHERE id = $1", &[&token_id]).await?;
    // La columna verificada depende del canal; es valor fijo del trait, no input.
    if C::verified_column() == "vemail" {
        db::execute("UPDATE users SET vemail = $2 WHERE id = $1", &[&user_id, &dest]).await?;
    } else {
        db::execute("UPDATE users SET vphone = $2 WHERE id = $1", &[&user_id, &dest]).await?;
    }
    Ok(ConfirmOutput { verified: true })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codigo_siempre_seis_digitos() {
        for _ in 0..200 {
            let c = new_code();
            assert_eq!(c.len(), 6);
            assert!(c.parse::<u32>().is_ok());
            assert_ne!(c.as_bytes()[0], b'0');
        }
    }
}
