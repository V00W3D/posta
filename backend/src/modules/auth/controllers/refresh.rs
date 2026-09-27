//! Controlador de refresh: declara `POST /auth/refresh` en el registro único.
//! Lee la cookie `posta_rt`, exige `Origin` de la allowlist CORS y rota el par.

use actix_web::{HttpRequest, web};

use crate::modules::auth::services::refresh;
use crate::modules::auth::users::RefreshTokens;
use crate::utils::config;
use crate::utils::error::AppError;
use crate::utils::routes::{DocResponse, Entry, Method, RouteSpec};

/// Extrae la cookie `posta_rt` del header `Cookie` (sin dependencias nuevas).
fn cookie_rt(req: &HttpRequest) -> Option<String> {
    req.headers()
        .get("cookie")?
        .to_str()
        .ok()?
        .split(';')
        .find_map(|p| {
            let (k, v) = p.trim().split_once('=')?;
            (k.trim() == RefreshTokens::COOKIE).then(|| v.trim().to_string())
        })
}

/// Rota el refresh de la cookie y responde 200 con access nuevo + `Set-Cookie`.
/// Sin cookie, vencida o revocada es 401; el reuso revoca la familia (401).
async fn handler(req: HttpRequest) -> Result<actix_web::HttpResponse, AppError> {
    let cfg = config::get();
    let origin = req.headers().get("origin").and_then(|v| v.to_str().ok());
    RefreshTokens::exigir_origen(origin, &cfg.cors_origins)?;
    let raw = cookie_rt(&req)
        .filter(|v| !v.is_empty())
        .ok_or(AppError::Unauthorized)?;
    let ua = req
        .headers()
        .get("user-agent")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("unknown");
    let (out, nuevo_refresh, _) = refresh::execute(&raw, ua).await?;
    Ok(actix_web::HttpResponse::Ok()
        .insert_header((
            "set-cookie",
            RefreshTokens::set_cookie(&nuevo_refresh, cfg.cookie_secure),
        ))
        .json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "RefreshOutput",
        about: "Par rotado: access nuevo (15 min) + `Set-Cookie` con refresh nuevo.",
        example: Some(
            r#"{"token": "ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12"}"#,
        ),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Sin cookie, vencida, revocada o reusada (el reuso revoca toda la familia).",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 403,
        schema: "ErrorEnvelope",
        about: "`Origin` fuera de la allowlist de CORS.",
        example: Some(r#"{"error":{"code":"FORBIDDEN","message":"Prohibido"}}"#),
    },
];

/// Arma la entrada de `POST /auth/refresh`: rota por cookie y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/auth/refresh",
            module: None,
            access: crate::utils::routes::Access::Public,
            about: "Rota el refresh de la cookie y devuelve un access nuevo",
            tag: "Auth",
            docs: Some(
                "Lee la cookie `posta_rt`, verifica hash+vigencia, marca `usado_at` y emite el par nuevo en la misma familia; el reuso de una cookie ya usada revoca TODA la familia (detección de robo). Exige `Origin` de la allowlist de CORS.",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}
