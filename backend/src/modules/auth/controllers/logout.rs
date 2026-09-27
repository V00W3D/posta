//! Controlador de logout: declara `POST /logout` en el registro único.
//! Solo declara; revoca la sesión del portador y la familia del refresh,
//! exige `Origin` de la allowlist CORS y limpia la cookie. Responde 200.

use actix_web::{HttpRequest, web};

use crate::modules::auth::contracts::logout::Output;
use crate::modules::auth::services::logout;
use crate::modules::auth::users::RefreshTokens;
use crate::utils::auth::AuthUser;
use crate::utils::config;
use crate::utils::error::AppError;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Revoca access + familia del refresh (si hay cookie) y limpia la cookie.
async fn handler(req: HttpRequest, me: AuthUser) -> Result<actix_web::HttpResponse, AppError> {
    let cfg = config::get();
    let origin = req.headers().get("origin").and_then(|v| v.to_str().ok());
    RefreshTokens::exigir_origen(origin, &cfg.cors_origins)?;
    let crudo: Option<String> = req
        .headers()
        .get("cookie")
        .and_then(|v| v.to_str().ok())
        .and_then(|c| {
            c.split(';').find_map(|p| {
                let (k, v) = p.trim().split_once('=')?;
                (k.trim() == RefreshTokens::COOKIE).then(|| v.trim().to_string())
            })
        });
    let out: Output = logout::execute(
        me.session_id,
        crudo.as_deref(),
        me.user_id,
        &crate::modules::auth::services::login::ip_de(&req),
    )
    .await?;
    Ok(actix_web::HttpResponse::Ok()
        .insert_header(("set-cookie", RefreshTokens::clear_cookie()))
        .json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "LogoutOutput",
        about: "Sesión y familia revocadas; la cookie queda limpia.",
        example: Some(r#"{"revoked": true}"#),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión ya no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 403,
        schema: "ErrorEnvelope",
        about: "`Origin` fuera de la allowlist de CORS.",
        example: Some(r#"{"error":{"code":"FORBIDDEN","message":"Prohibido"}}"#),
    },
];

/// Arma la entrada de `POST /logout`: exige sesión, revoca y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/logout",
            module: None,
            access: Access::Session,
            about: "Cierra la sesión del portador y limpia el refresh",
            tag: "Auth",
            docs: Some(
                "Revoca la sesión del token portador (`revoked_at = now()`), revoca la familia del refresh de la cookie (si hay) y limpia la cookie con `Set-Cookie` vacía. Exige `Origin` de la allowlist de CORS. Idempotente.",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}
