//! Controladores de recovery: dos rutas públicas sin oráculo.
//! `POST /recovery/request` siempre responde 200 (429 si se excede el límite);
//! `POST /recovery/reset` actualiza la clave con el token, revoca todas las
//! sesiones del usuario y responde 200.

use actix_web::{HttpRequest, web};

use crate::modules::auth::contracts::recovery::{
    RequestInput, RequestOutput, ResetInput, ResetOutput,
};
use crate::modules::auth::services::recovery;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

async fn request(
    req: HttpRequest,
    b: web::Json<RequestInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <RequestInput as validator::Validate>::validate(&input)?;
    let out: RequestOutput =
        recovery::request(input, &crate::modules::auth::services::login::ip_de(&req)).await?;
    Ok(res::status(200).json(out))
}

async fn reset(b: web::Json<ResetInput>) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <ResetInput as validator::Validate>::validate(&input)?;
    let out: ResetOutput = recovery::reset(input).await?;
    Ok(res::status(200).json(out))
}

const REQUEST_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "RecoveryRequestOutput",
        about: "Siempre 200, exista o no la cuenta (sin oráculo); si existe, el token va al email registrado (log, sin SMTP real).",
        example: Some(r#"{"expires_in_secs": 3600}"#),
    },
    DocResponse {
        code: 429,
        schema: "ErrorEnvelope",
        about: "Más de 5 pedidos para el mismo email en 15 minutos; reintentar tras `Retry-After` (segundos).",
        example: Some(r#"{"error":{"code":"TOO_MANY_REQUESTS","message":"Demasiados intentos"}}"#),
    },
];

const RESET_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "RecoveryResetOutput",
        about: "Clave actualizada con Argon2 y token marcado como usado.",
        example: Some(r#"{"reset": true}"#),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "El token no coincide, venció o ya se usó (no se dice cuál).",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
];

/// Arma las dos entradas de recovery del registro único.
pub fn routes() -> Vec<Entry> {
    vec![
        (
            RouteSpec {
                method: Method::Post,
                path: "/recovery/request",
                module: None,
                access: Access::Public,
                about: "Pide un token de recovery para el email",
                tag: "Auth",
                docs: Some(
                    "Si la cuenta existe, guarda un token hasheado (60 min) y lo manda al email registrado de mentira (va al log, no hay SMTP real). Siempre 200 para no revelar si el email existe. Límite: 5 pedidos por email cada 15 minutos (429 con `Retry-After`).",
                ),
                request: Some("RecoveryRequestInput"),
                request_example: Some(r#"{"email": "juan@example.com"}"#),
                responses: REQUEST_RESPONSES,
            },
            web::post().to(request),
        ),
        (
            RouteSpec {
                method: Method::Post,
                path: "/recovery/reset",
                module: None,
                access: Access::Public,
                about: "Resetea la clave con el token de recovery",
                tag: "Auth",
                docs: Some(
                    "Compara el token por hash, marca el token usado y actualiza la clave con Argon2 (misma política fuerte del registro).",
                ),
                request: Some("RecoveryResetInput"),
                request_example: Some(r#"{"token": "ab12ab12", "new_password": "Clave1234!"}"#),
                responses: RESET_RESPONSES,
            },
            web::post().to(reset),
        ),
    ]
}
