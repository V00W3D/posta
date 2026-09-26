//! Service de login: verifica credenciales y abre access de 15 min + refresh de 30d.
//! Si la identidad no existe, verifica contra el hash dummy para igualar
//! tiempos y responde `Unauthorized` igual (no revela qué falló).

use crate::modules::auth::contracts::login::{Input, Output};
use crate::modules::auth::users::{Devices, RefreshTokens, Sessions, Users};
use crate::utils::crypto::{dummy_hash, generate_token, verify_password};
use crate::utils::db;
use crate::utils::error::AppError;

/// Ventana del límite de login (15 minutos, como verify/recovery).
const VENTANA_SEGS: u64 = 15 * 60;
/// Máximo de logins fallidos por identidad dentro de la ventana.
const MAX_FALLOS: u32 = 5;

/// Fallos de login por identidad normalizada: (fallos en la ventana, inicio).
static FALLOS: std::sync::Mutex<Option<std::collections::HashMap<String, (u32, std::time::Instant)>>> =
    std::sync::Mutex::new(None);

/// Anota un fallo; al agotar el cupo devuelve los segundos de espera.
/// Las entradas vencidas se purgan en cada pasada para acotar el mapa.
fn anota_fallo(identidad: &str, ahora: std::time::Instant) -> Result<(), u64> {
    // Lock envenenado: fail-open (permite el intento) en vez de panicar el worker.
    let Ok(mut guard) = FALLOS.lock() else {
        return Ok(());
    };
    let mapa = guard.get_or_insert_with(std::collections::HashMap::new);
    mapa.retain(|_, (_, inicio)| ahora.duration_since(*inicio).as_secs() < VENTANA_SEGS);
    match mapa.get_mut(identidad) {
        Some((n, inicio)) => {
            *n += 1;
            if *n >= MAX_FALLOS {
                let espera = VENTANA_SEGS.saturating_sub(ahora.duration_since(*inicio).as_secs()).max(1);
                return Err(espera);
            }
            Ok(())
        }
        None => {
            mapa.insert(identidad.to_string(), (1, ahora));
            Ok(())
        }
    }
}

/// Limpia el cupo de la identidad (login válido antes de agotar).
fn limpia_cupo(identidad: &str) {
    if let Ok(mut guard) = FALLOS.lock()
        && let Some(mapa) = guard.as_mut()
    {
        mapa.remove(identidad);
    }
}

/// Abre una sesión para la identidad dada.
/// Falla con `Unauthorized` si la identidad no existe o la clave no coincide;
/// con 429 si se agotaron los 5 fallos de la ventana (15 min). Solo cuentan
/// los fallos: el acierto limpia el cupo.
/// Devuelve el access (15 min), el refresh crudo (30d, familia nueva) y su familia.
pub async fn execute(input: Input, user_agent: String) -> Result<(Output, String, uuid::Uuid), AppError> {
    // El email se guarda en minúsculas; si parece email, se busca así.
    let lookup = if input.identity.contains('@') {
        input.identity.trim().to_lowercase()
    } else {
        input.identity.trim().to_string()
    };
    let found = Users::find_by_identity(&lookup).await?;
    let (user_id, pass_hash, username) = match found {
        Some(v) => v,
        None => {
            // Sin cuenta: igualar tiempos contra el dummy y negar igual.
            let dummy = dummy_hash();
            let _ = verify_password(&input.password, &dummy).await;
            if let Err(espera) = anota_fallo(&lookup, std::time::Instant::now()) {
                return Err(AppError::RateLimited(espera));
            }
            return Err(AppError::Unauthorized);
        }
    };
    if verify_password(&input.password, &pass_hash).await.is_err() {
        if let Err(espera) = anota_fallo(&lookup, std::time::Instant::now()) {
            return Err(AppError::RateLimited(espera));
        }
        return Err(AppError::Unauthorized);
    }
    limpia_cupo(&lookup);

    let (token, token_hash) = generate_token();
    let (refresh_raw, refresh_hash) = generate_token();
    let uid = user_id.into_uuid();
    db::tx(async |c| {
        let ua = if user_agent.trim().is_empty() {
            "unknown"
        } else {
            user_agent.trim()
        };
        let device_id = Devices::find_or_create_web(c, &user_id, ua).await?;
        Sessions::open(c, &user_id, &device_id, &token_hash).await?;
        let fam = RefreshTokens::emitir(c, &uid, None, &refresh_hash).await?;
        tracing::info!(%uid, "sesión abierta");
        Ok((Output { token, user_id: uid, username }, refresh_raw, fam))
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn aislado() -> (String, std::sync::MutexGuard<'static, ()>) {
        static CANDADO: std::sync::Mutex<()> = std::sync::Mutex::new(());
        let candado = CANDADO.lock().expect("lock");
        FALLOS.lock().expect("lock").take();
        ("juan".to_string(), candado)
    }

    #[test]
    fn cuatro_fallos_pasan_y_el_quinto_es_429() {
        let (id, _c) = aislado();
        let ahora = std::time::Instant::now();
        for _ in 0..MAX_FALLOS - 1 {
            assert!(anota_fallo(&id, ahora).is_ok());
        }
        let espera = anota_fallo(&id, ahora).expect_err("el 5to vuela");
        assert!(espera > 0 && espera <= VENTANA_SEGS);
    }

    #[test]
    fn el_acierto_limpia_el_cupo() {
        let (id, _c) = aislado();
        let ahora = std::time::Instant::now();
        for _ in 0..MAX_FALLOS - 1 {
            assert!(anota_fallo(&id, ahora).is_ok());
        }
        limpia_cupo(&id);
        assert!(anota_fallo(&id, ahora).is_ok());
    }
}
