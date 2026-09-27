//! Service de verificación parametrizado por canal: genera un código de
//! 6 dígitos, lo guarda hasheado en `user_tokens` (15 min) y lo "envía" por el
//! canal dado. No hay SMTP ni SMS real: los canales `EmailChannel` y
//! `SmsChannel` solo lo registran con `tracing::info` (a propósito para el
//! TFI: el tribunal ve el código en el log y no se inventa infraestructura).

use rand::RngExt;
use uuid::Uuid;

use crate::utils::crypto::{ct_eq, hash_token};
use crate::utils::db;
use crate::utils::error::AppError;

use crate::modules::auth::contracts::verify::{
    ConfirmInput, ConfirmOutput, RequestInput, RequestOutput,
};

/// Minutos de vigencia del código (ventana corta, no input del cliente).
pub const EXPIRY_MINUTES: i32 = 15;
/// Segundos de vigencia, para la salida (`15 * 60`).
pub const EXPIRY_SECS: i64 = 900;

/// Ventana del límite de intentos de `confirm` (15 minutos, como recovery).
const VENTANA_SEGS: u64 = 15 * 60;
/// Máximo de intentos fallidos por usuario y canal dentro de la ventana.
const MAX_FALLOS: u32 = 5;

/// Fallos de `confirm` por usuario+canal: (fallos en la ventana, inicio).
static FALLOS: std::sync::Mutex<
    Option<std::collections::HashMap<String, (u32, std::time::Instant)>>,
> = std::sync::Mutex::new(None);

/// Clave del contador: usuario más canal (cada canal tiene su cupo).
fn clave(user_id: &Uuid, kind: &str) -> String {
    format!("{user_id}:{kind}")
}

/// Anota un fallo; al agotar el cupo devuelve los segundos de espera.
/// Las entradas vencidas se purgan en cada pasada para acotar el mapa.
fn anota_fallo(user_id: &Uuid, kind: &str, ahora: std::time::Instant) -> Result<(), u64> {
    // Lock envenenado: fail-open (permite el intento) en vez de panicar el worker.
    let Ok(mut guard) = FALLOS.lock() else {
        return Ok(());
    };
    let mapa = guard.get_or_insert_with(std::collections::HashMap::new);
    mapa.retain(|_, (_, inicio)| ahora.duration_since(*inicio).as_secs() < VENTANA_SEGS);
    let k = clave(user_id, kind);
    match mapa.get_mut(&k) {
        Some((n, inicio)) => {
            *n += 1;
            if *n >= MAX_FALLOS {
                let espera = VENTANA_SEGS
                    .saturating_sub(ahora.duration_since(*inicio).as_secs())
                    .max(1);
                return Err(espera);
            }
            Ok(())
        }
        None => {
            mapa.insert(k, (1, ahora));
            Ok(())
        }
    }
}

/// Limpia el cupo del usuario+canal (lo llamó bien antes de agotar).
fn limpia_cupo(user_id: &Uuid, kind: &str) {
    if let Ok(mut guard) = FALLOS.lock()
        && let Some(mapa) = guard.as_mut()
    {
        mapa.remove(&clave(user_id, kind));
    }
}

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
        tracing::info!(canal = "email", destino = %enmascarar(dest), codigo_hash = %hash_corto(code), "código de verificación enviado (sin SMTP real)");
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
        tracing::info!(canal = "sms", destino = %enmascarar(dest), codigo_hash = %hash_corto(code), "código de verificación enviado (sin SMS real)");
    }
}

/// Huella corta del código para depurar sin exponer el secreto (8 hex del SHA-256).
fn hash_corto(code: &str) -> String {
    hash_token(code).chars().take(8).collect()
}

/// Enmascara el destino: muestra parcial para depurar sin exponerlo entero
/// (`j***@example.com`, `+549***4567`; lo muy corto va casi todo tapado).
fn enmascarar(dest: &str) -> String {
    if let Some((local, dom)) = dest.split_once('@') {
        let l: Vec<char> = local.chars().collect();
        let visible: String = l.iter().take(1).collect();
        return format!("{visible}***@{dom}");
    }
    let d: Vec<char> = dest.chars().collect();
    if d.len() <= 4 {
        return "***".to_string();
    }
    let ultimos: String = d[d.len() - 4..].iter().collect();
    format!("***{ultimos}")
}

/// Genera un código de 6 dígitos (100000 a 999999, nunca con cero inicial).
fn new_code() -> String {
    rand::rng().random_range(100_000..1_000_000).to_string()
}

/// Pide un código para el destino dado: lo guarda hasheado y lo envía por el canal.
/// Falla con 400 si el destino es inválido para el canal.
pub async fn request<C: Sender>(
    user_id: Uuid,
    input: RequestInput,
) -> Result<RequestOutput, AppError> {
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

/// Confirma el código: lo compara por hash en tiempo constante, marca el
/// token usado y el destino como verificado en `users`. Falla con 401 si el
/// código no coincide o venció; con 429 si se agotaron los 5 intentos de la
/// ventana (15 min), caso en que el código se invalida y hay que pedir otro.
pub async fn confirm<C: Sender>(
    user_id: Uuid,
    input: ConfirmInput,
) -> Result<ConfirmOutput, AppError> {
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
    // Comparación en tiempo constante: no filtra por tiempo el acierto parcial.
    if !ct_eq(&pending_hash, &hash) {
        if let Err(espera) = anota_fallo(&user_id, C::kind(), std::time::Instant::now()) {
            let token_id: Uuid = row
                .try_get("id")
                .map_err(|e| AppError::internal(e.to_string()))?;
            db::execute(
                "UPDATE user_tokens SET used_at = now() WHERE id = $1",
                &[&token_id],
            )
            .await?;
            return Err(AppError::RateLimited(espera));
        }
        return Err(AppError::Unauthorized);
    }
    limpia_cupo(&user_id, C::kind());
    let token_id: Uuid = row
        .try_get("id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let payload: Option<String> = row
        .try_get("payload")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let dest = payload.unwrap_or_default();
    db::execute(
        "UPDATE user_tokens SET used_at = now() WHERE id = $1",
        &[&token_id],
    )
    .await?;
    // La columna verificada depende del canal; es valor fijo del trait, no input.
    if C::verified_column() == "vemail" {
        db::execute(
            "UPDATE users SET vemail = $2 WHERE id = $1",
            &[&user_id, &dest],
        )
        .await?;
    } else {
        db::execute(
            "UPDATE users SET vphone = $2 WHERE id = $1",
            &[&user_id, &dest],
        )
        .await?;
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

    /// Aísla el contador global entre tests (corre en paralelo por defecto).
    fn aislado() -> (Uuid, std::sync::MutexGuard<'static, ()>) {
        static CANDADO: std::sync::Mutex<()> = std::sync::Mutex::new(());
        let candado = CANDADO.lock().expect("lock");
        FALLOS.lock().expect("lock").take();
        (Uuid::new_v4(), candado)
    }

    #[test]
    fn cuatro_fallos_pasan_y_el_quinto_es_429() {
        let (uid, _candado) = aislado();
        let ahora = std::time::Instant::now();
        for _ in 0..MAX_FALLOS - 1 {
            assert!(anota_fallo(&uid, "email_verification", ahora).is_ok());
        }
        let espera = anota_fallo(&uid, "email_verification", ahora).expect_err("el 5to vuela");
        assert!(espera > 0 && espera <= VENTANA_SEGS);
    }

    #[test]
    fn el_valido_en_el_medio_limpia_el_cupo() {
        let (uid, _candado) = aislado();
        let ahora = std::time::Instant::now();
        for _ in 0..MAX_FALLOS - 1 {
            assert!(anota_fallo(&uid, "email_verification", ahora).is_ok());
        }
        limpia_cupo(&uid, "email_verification");
        assert!(anota_fallo(&uid, "email_verification", ahora).is_ok());
    }

    #[test]
    fn canales_distintos_no_comparten_cupo() {
        let (uid, _candado) = aislado();
        let ahora = std::time::Instant::now();
        for _ in 0..MAX_FALLOS - 1 {
            assert!(anota_fallo(&uid, "email_verification", ahora).is_ok());
        }
        assert!(anota_fallo(&uid, "phone_verification", ahora).is_ok());
    }

    #[test]
    fn ventana_vencida_renueva_el_cupo() {
        let (uid, _candado) = aislado();
        let inicio = std::time::Instant::now();
        for _ in 0..MAX_FALLOS - 1 {
            assert!(anota_fallo(&uid, "email_verification", inicio).is_ok());
        }
        assert!(anota_fallo(&uid, "email_verification", inicio).is_err());
        let despues = inicio + std::time::Duration::from_secs(VENTANA_SEGS + 1);
        assert!(anota_fallo(&uid, "email_verification", despues).is_ok());
    }

    #[test]
    fn enmascara_sin_exponer_secreto() {
        let m = enmascarar("juan@example.com");
        assert!(m.contains("@example.com"));
        assert!(!m.contains("juan"));
        let t = enmascarar("+5493811234567");
        assert!(t.ends_with("4567"));
        assert!(!t.contains("381123"));
        assert_eq!(hash_corto("123456").len(), 8);
        assert_ne!(hash_corto("123456"), hash_corto("123457"));
    }
}
