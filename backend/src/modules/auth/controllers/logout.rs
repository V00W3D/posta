//! Controlador de logout: declara `POST /logout` en el registro único.
//! Solo declara; revoca la sesión del portador y responde 200.
//! El token viaja como header (no es parte del contrato): el extractor
//! `AuthUser` lo valida, por eso no usa `endpoint_of`.

use actix_web::web;

use crate::modules::auth::contracts::logout::Output;
use crate::modules::auth::services::logout;
use crate::utils::auth::AuthUser;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Revoca la sesión del portador (idempotente) y responde 200.
async fn handler(me: AuthUser) -> Result<actix_web::HttpResponse, AppError> {
    let out: Output = logout::execute(me.session_id).await?;
    Ok(res::status(200).json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "LogoutOutput",
        about: "Sesión revocada; el token ya no sirve.",
        example: Some(r#"{"revoked": true}"#),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión ya no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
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
            about: "Cierra la sesión del portador",
            tag: "Auth",
            docs: Some("Revoca la sesión del token portador (`revoked_at = now()`). Idempotente: el token queda inútil aunque se llame dos veces."),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}
