//! Service de recovery: emite un token de 60 minutos al email registrado
//! (siempre 200, sin oráculo) y resetea la clave con Argon2 marcando el
//! token como usado y revocando todas las sesiones y refresh del usuario en
//! la misma transacción (clave nueva = sesiones y refresh viejos mueren). El canal es de mentira
//! al log, como verify.
//!
//! Anti-spam: `POST /recovery/request` se limita a 5 intentos por email
//! normalizado cada 15 minutos (contador en memoria con `Mutex` + `HashMap` +
//! `Instant` std, sin dependencias nuevas); el 6to responde 429 con
//! `Retry-After`. Las entradas vencidas se purgan en cada chequeo.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use uuid::Uuid;

use crate::modules::auth::contracts::recovery::{
    RequestInput, RequestOutput, ResetInput, ResetOutput,
};
use crate::modules::auth::users::Users;
use crate::utils::crypto::{ct_eq, generate_token, hash_password, hash_token};
use crate::utils::db;
use crate::utils::error::AppError;

/// `kind` en `user_tokens` para recovery.
const KIND: &str = "password_reset";
/// Minutos de vigencia del token (ventana de una hora, no input del cliente).
pub const EXPIRY_MINUTES: i32 = 60;
/// Segundos de vigencia, para la salida (`60 * 60`).
pub const EXPIRY_SECS: i64 = 3600;

/// Ventana del límite de pedidos de recovery (15 minutos).
const WINDOW: Duration = Duration::from_secs(15 * 60);
/// Máximo de pedidos por email normalizado dentro de la ventana.
const MAX_ATTEMPTS: u32 = 5;

/// Huella corta del token para depurar sin exponer el secreto (8 hex del SHA-256).
fn hash_corto(token: &str) -> String {
    hash_token(token).chars().take(8).collect()
}

/// Enmascara el destino igual que verify (`j***@example.com`; lo muy corto tapado).
fn enmascarar(dest: &str) -> String {
    if let Some((local, dom)) = dest.split_once('@') {
        let visible: String = local.chars().take(1).collect();
        return format!("{visible}***@{dom}");
    }
    if dest.chars().count() <= 4 {
        return "***".to_string();
    }
    let ultimos: String = dest
        .chars()
        .rev()
        .take(4)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .collect();
    format!("***{ultimos}")
}

/// Contador en memoria por email: (intentos en la ventana, inicio de ventana).
static ATTEMPTS: Mutex<Option<HashMap<String, (u32, Instant)>>> = Mutex::new(None);

/// Chequea y anota un intento para ese email; al exceder devuelve los segundos
/// de espera hasta que se renueva la ventana. Purga entradas vencidas en cada
/// pasada para que el mapa no crezca sin cota.
fn check_limit(email: &str, now: Instant) -> Result<(), u64> {
    // Lock envenenado: fail-open (permite el intento) en vez de panicar el worker.
    let Ok(mut guard) = ATTEMPTS.lock() else {
        return Ok(());
    };
    let map = guard.get_or_insert_with(HashMap::new);
    map.retain(|_, (_, start)| now.duration_since(*start) < WINDOW);
    match map.get_mut(email) {
        Some((count, start)) => {
            if *count >= MAX_ATTEMPTS {
                let wait = WINDOW
                    .checked_sub(now.duration_since(*start))
                    .map(|d| d.as_secs().max(1))
                    .unwrap_or(1);
                return Err(wait);
            }
            *count += 1;
            Ok(())
        }
        None => {
            map.insert(email.to_string(), (1, now));
            Ok(())
        }
    }
}

/// Pide un token de recovery: si la cuenta existe, lo guarda hasheado y lo
/// manda al email registrado (log, sin SMTP real). Siempre éxito, exista o
/// no (no revela si el email está registrado). Limitado a 5 intentos por
/// email cada 15 minutos (429 con `Retry-After` al exceder).
/// La auditoría va al log estructurado (`auth.recovery_request`, sin secretos).
pub async fn request(input: RequestInput, ip: &str) -> Result<RequestOutput, AppError> {
    if let Err(wait) = check_limit(&input.email, Instant::now()) {
        return Err(AppError::RateLimited(wait));
    }
    if let Some(user_id) = Users::find_by_email(&input.email).await? {
        let (token, token_hash) = generate_token();
        let uid = user_id.into_uuid();
        db::execute(
            "DELETE FROM user_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL",
            &[&uid, &KIND],
        )
        .await?;
        db::execute(
            "INSERT INTO user_tokens (user_id, kind, token_hash, payload, expires_at) VALUES ($1, $2, $3, $4, NOW() + ($5::INTEGER * INTERVAL '1 minute'))",
            &[&uid, &KIND, &token_hash, &input.email, &EXPIRY_MINUTES],
        )
        .await?;
        // Canal de mentira: el código viaja al log para la demo, pero el LOG
        // va enmascarado (hash-8 + destino parcial, como verify), nunca en claro.
        tracing::info!(canal = "email", destino = %enmascarar(&input.email), token_hash = %hash_corto(&token), "token de recovery (sin SMTP real)");
    }
    tracing::info!(evento = "auth.recovery_request", ip = %ip, "pedido de recovery");
    Ok(RequestOutput {
        expires_in_secs: EXPIRY_SECS,
    })
}

/// Resetea la clave con el token: lo compara por hash, marca el token usado,
/// actualiza el hash Argon2 y revoca TODAS las sesiones y familias de refresh
/// del usuario en la misma transacción (clave nueva = sesiones y refresh
/// viejos mueren, incluso los de otros dispositivos). Falla con 401 si el
/// token no coincide o venció.
pub async fn reset(input: ResetInput) -> Result<ResetOutput, AppError> {
    let hash = hash_token(input.token.trim());
    let row = db::query_opt(
        "SELECT id, user_id, token_hash FROM user_tokens WHERE kind = $1 AND token_hash = $2 AND used_at IS NULL AND expires_at > now()",
        &[&KIND, &hash],
    )
    .await?;
    // Recomparación en tiempo constante en código: el `WHERE` ubica por
    // índice, pero la decisión final no cortocircuita por byte.
    if let Some(ref r) = row {
        let guardado: String = r
            .try_get("token_hash")
            .map_err(|e| AppError::internal(e.to_string()))?;
        if !ct_eq(&guardado, &hash) {
            return Err(AppError::Unauthorized);
        }
    }
    let row = db::req(row, || AppError::Unauthorized)?;
    let token_id: Uuid = row
        .try_get("id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let user_id: Uuid = row
        .try_get("user_id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let pass_hash = hash_password(&input.new_password).await?;
    db::tx(async |c| {
        use crate::utils::db::DbConn;
        c.exec("UPDATE users SET pass_hash = $2 WHERE id = $1", &[&user_id, &pass_hash])
            .await?;
        c.exec(
            "UPDATE user_tokens SET used_at = now() WHERE id = $1",
            &[&token_id],
        )
        .await?;
        c.exec(
            "UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL",
            &[&user_id],
        )
        .await?;
        c.exec(
            "UPDATE refresh_tokens SET revocado_at = now() WHERE user_id = $1 AND revocado_at IS NULL",
            &[&user_id],
        )
        .await?;
        tracing::info!(%user_id, "clave reseteada por recovery");
        Ok(ResetOutput { reset: true })
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Candado para serializar los tests del límite: comparten el mapa
    /// global y corren en paralelo por defecto (flaky sin esto).
    static CANDADO: Mutex<()> = Mutex::new(());

    /// Limpia el contador global para aislar cada test del límite.
    /// Devuelve el candado: soltalo al final del test (guarda `_candado`).
    fn limpia() -> std::sync::MutexGuard<'static, ()> {
        let candado = CANDADO.lock().expect("lock");
        ATTEMPTS.lock().expect("lock").take();
        candado
    }

    #[test]
    fn quinto_pasa_y_sexto_es_429() {
        let _candado = limpia();
        let ahora = Instant::now();
        for _ in 0..MAX_ATTEMPTS {
            assert!(check_limit("juan@ejemplo.com", ahora).is_ok());
        }
        let espera = check_limit("juan@ejemplo.com", ahora).expect_err("el 6to vuela");
        assert!(espera > 0 && espera <= WINDOW.as_secs());
    }

    #[test]
    fn ventana_vencida_renueva_el_cupo_y_purga() {
        let _candado = limpia();
        let inicio = Instant::now();
        for _ in 0..MAX_ATTEMPTS {
            assert!(check_limit("ana@ejemplo.com", inicio).is_ok());
        }
        assert!(check_limit("ana@ejemplo.com", inicio).is_err());
        let despues = inicio + WINDOW + Duration::from_secs(1);
        assert!(check_limit("ana@ejemplo.com", despues).is_ok());
        let guard = ATTEMPTS.lock().expect("lock");
        let mapa = guard.as_ref().expect("mapa");
        assert_eq!(mapa.len(), 1);
        assert_eq!(mapa["ana@ejemplo.com"].0, 1);
    }

    #[test]
    fn emails_distintos_no_comparten_cupo() {
        let _candado = limpia();
        let ahora = Instant::now();
        for _ in 0..MAX_ATTEMPTS {
            assert!(check_limit("uno@ejemplo.com", ahora).is_ok());
        }
        assert!(check_limit("uno@ejemplo.com", ahora).is_err());
        assert!(check_limit("otro@ejemplo.com", ahora).is_ok());
    }
}
