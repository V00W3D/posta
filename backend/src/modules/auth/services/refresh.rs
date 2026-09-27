//! Service de refresh: rota el par access+refresh de la misma familia.
//! Sin cookie, vencida o revocada es 401; si la cookie ya se usó, revoca
//! TODA la familia y responde 401 (detección de robo: el ladrón y el dueño
//! compiten por la misma cookie y el reuso delata el robo).

use crate::modules::auth::contracts::refresh::Output;
use crate::modules::auth::users::{Devices, RefreshTokens, Sessions};
use crate::utils::crypto::{generate_token, hash_token};
use crate::utils::db;
use crate::utils::error::AppError;

/// Decisión pura ante el estado del refresh presentado (testeable sin base).
#[derive(Debug, PartialEq)]
pub enum Decision {
    /// Rotar: emitir par nuevo en la misma familia.
    Rotar,
    /// Reuso de cookie ya usada: revocar toda la familia (posible robo).
    RevocarFamilia,
}

/// Decide qué hacer según si el refresh ya se marcó usado.
pub fn decidir(usado: bool) -> Decision {
    if usado {
        Decision::RevocarFamilia
    } else {
        Decision::Rotar
    }
}

/// Rota el refresh crudo: verifica hash+vigencia, marca `usado_at` y emite
/// el par nuevo en la misma familia. Devuelve access nuevo, refresh nuevo y familia.
/// Falla con 401 sin fila vigente; ante reuso revoca la familia y falla con 401.
pub async fn execute(
    raw: &str,
    user_agent: &str,
) -> Result<(Output, String, uuid::Uuid), AppError> {
    let hash = hash_token(raw.trim());
    let fila = RefreshTokens::vigente_por_hash(&hash).await?;
    let fila = db::req(fila, || AppError::Unauthorized)?;
    if decidir(fila.usado) == Decision::RevocarFamilia {
        RefreshTokens::revocar_familia(&fila.familia).await?;
        return Err(AppError::Unauthorized);
    }
    let (access_raw, access_hash) = generate_token();
    let (refresh_raw, refresh_hash) = generate_token();
    let uid = fila.user_id;
    let fam = fila.familia;
    let ua = user_agent.to_string();
    db::tx(async |c| {
        RefreshTokens::marcar_usado(c, &fila.id).await?;
        RefreshTokens::emitir(c, &uid, Some(fam), &refresh_hash).await?;
        let user_id = crate::utils::db::Id::new(uid);
        let device_id = Devices::find_or_create_web(c, &user_id, ua.trim()).await?;
        Sessions::open(c, &user_id, &device_id, &access_hash).await?;
        Ok((Output { token: access_raw }, refresh_raw, fam))
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sin_usar_rota_y_usado_rebota_toda_la_familia() {
        assert_eq!(decidir(false), Decision::Rotar);
        assert_eq!(decidir(true), Decision::RevocarFamilia);
    }

    #[test]
    fn access_renovado_expira_en_15_minutos() {
        assert_eq!(Sessions::MINUTOS, 15);
    }

    #[test]
    fn csrf_origen_ajeno_es_403_y_sin_origin_pasa() {
        let permitidos = vec!["http://localhost:1420".to_string()];
        assert!(RefreshTokens::exigir_origen(None, &permitidos).is_ok());
        assert!(RefreshTokens::exigir_origen(Some("http://localhost:1420"), &permitidos).is_ok());
        assert!(RefreshTokens::exigir_origen(Some("https://evil.com"), &permitidos).is_err());
    }

    #[test]
    fn cookie_lleva_flags_y_limpieza_expira() {
        let c = RefreshTokens::set_cookie("abc", false);
        assert!(c.starts_with("posta_rt=abc"));
        assert!(c.contains("HttpOnly") && c.contains("SameSite=Lax") && c.contains("Path=/"));
        assert!(!c.contains("Secure"));
        assert!(RefreshTokens::set_cookie("abc", true).contains("Secure"));
        assert!(RefreshTokens::clear_cookie().contains("Max-Age=0"));
    }
}
