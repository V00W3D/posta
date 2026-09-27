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
static FALLOS: std::sync::Mutex<
    Option<std::collections::HashMap<String, (u32, std::time::Instant)>>,
> = std::sync::Mutex::new(None);

/// Fallos de login por IP remota: (fallos en la ventana, inicio).
static FALLOS_IP: std::sync::Mutex<
    Option<std::collections::HashMap<String, (u32, std::time::Instant)>>,
> = std::sync::Mutex::new(None);

/// Núcleo del contador: anota en el mapa dado; al agotar devuelve la espera.
fn anota_en(
    mapa: &mut std::collections::HashMap<String, (u32, std::time::Instant)>,
    clave: &str,
    ahora: std::time::Instant,
) -> Result<(), u64> {
    mapa.retain(|_, (_, inicio)| ahora.duration_since(*inicio).as_secs() < VENTANA_SEGS);
    match mapa.get_mut(clave) {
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
            mapa.insert(clave.to_string(), (1, ahora));
            Ok(())
        }
    }
}

/// Anota un fallo; al agotar el cupo devuelve los segundos de espera.
/// Las entradas vencidas se purgan en cada pasada para acotar el mapa.
fn anota_fallo(identidad: &str, ahora: std::time::Instant) -> Result<(), u64> {
    // Lock envenenado: fail-open (permite el intento) en vez de panicar el worker.
    let Ok(mut guard) = FALLOS.lock() else {
        return Ok(());
    };
    let mapa = guard.get_or_insert_with(std::collections::HashMap::new);
    anota_en(mapa, identidad, ahora)
}

/// Anota un fallo por IP; misma ventana y cupo que por identidad (R10: ambas vías).
fn anota_fallo_ip(ip: &str, ahora: std::time::Instant) -> Result<(), u64> {
    let Ok(mut guard) = FALLOS_IP.lock() else {
        return Ok(());
    };
    let mapa = guard.get_or_insert_with(std::collections::HashMap::new);
    anota_en(mapa, ip, ahora)
}

/// Chequea ambos cupos (identidad e IP) y anota el fallo en los dos.
/// Si alguno se agotó devuelve la espera (el mínimo de ambas).
fn anota_fallo_ambos(identidad: &str, ip: &str, ahora: std::time::Instant) -> Result<(), u64> {
    let por_id = anota_fallo(identidad, ahora);
    let por_ip = anota_fallo_ip(ip, ahora);
    match (por_id, por_ip) {
        (Err(a), Err(b)) => Err(a.min(b)),
        (Err(a), _) | (_, Err(a)) => Err(a),
        _ => Ok(()),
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

/// Limpia el cupo de la IP (login válido antes de agotar).
fn limpia_cupo_ip(ip: &str) {
    if let Ok(mut guard) = FALLOS_IP.lock()
        && let Some(mapa) = guard.as_mut()
    {
        mapa.remove(ip);
    }
}

/// Extrae la IP remota del request (detrás de proxy vale el header que actix ya resolvió).
pub fn ip_de(req: &actix_web::HttpRequest) -> String {
    req.connection_info()
        .realip_remote_addr()
        .unwrap_or("unknown")
        .to_string()
}

/// Abre una sesión para la identidad dada.
/// Falla con `Unauthorized` si la identidad no existe o la clave no coincide;
/// con 429 si se agotaron los 5 fallos de la ventana (15 min) por identidad
/// o por IP (R10: ambas vías). Solo cuentan
/// los fallos: el acierto limpia ambos cupos.
/// Devuelve el access (15 min), el refresh crudo (30d, familia nueva) y su familia.
/// La auditoría va al log estructurado (`auth.login_ok` / `auth.login_fail`,
/// sin secretos); la tabla dedicada queda diferida.
pub async fn execute(
    input: Input,
    user_agent: String,
    ip: &str,
) -> Result<(Output, String, uuid::Uuid), AppError> {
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
            if let Err(espera) = anota_fallo_ambos(&lookup, ip, std::time::Instant::now()) {
                return Err(AppError::RateLimited(espera));
            }
            tracing::info!(evento = "auth.login_fail", ip = %ip, "login fallido");
            return Err(AppError::Unauthorized);
        }
    };
    if verify_password(&input.password, &pass_hash).await.is_err() {
        if let Err(espera) = anota_fallo_ambos(&lookup, ip, std::time::Instant::now()) {
            return Err(AppError::RateLimited(espera));
        }
        let uid = user_id.into_uuid();
        tracing::info!(evento = "auth.login_fail", user_id = %uid, ip = %ip, "login fallido");
        return Err(AppError::Unauthorized);
    }
    limpia_cupo(&lookup);
    limpia_cupo_ip(ip);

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
        tracing::info!(evento = "auth.login_ok", user_id = %uid, ip = %ip, "sesión abierta");
        Ok((
            Output {
                token,
                user_id: uid,
                username,
            },
            refresh_raw,
            fam,
        ))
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
        FALLOS_IP.lock().expect("lock").take();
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

    #[test]
    fn cupo_por_ip_independiente_de_identidad() {
        let (_id, _c) = aislado();
        let ahora = std::time::Instant::now();
        for _ in 0..MAX_FALLOS - 1 {
            assert!(anota_fallo_ip("10.0.0.1", ahora).is_ok());
        }
        // La identidad sigue con cupo aunque la IP esté al límite.
        assert!(anota_fallo("juan", ahora).is_ok());
        assert!(anota_fallo_ip("10.0.0.1", ahora).is_err());
    }

    #[test]
    fn ambos_cupos_se_anotan_y_se_limpian() {
        let (id, _c) = aislado();
        let ahora = std::time::Instant::now();
        assert!(anota_fallo_ambos(&id, "10.0.0.2", ahora).is_ok());
        limpia_cupo(&id);
        limpia_cupo_ip("10.0.0.2");
        assert!(anota_fallo_ambos(&id, "10.0.0.2", ahora).is_ok());
    }
}
