//! Controladores de verificación: cuatro rutas que comparten un service
//! parametrizado por canal. Cada handler exige sesión, pide o confirma el
//! código de 6 dígitos y responde 201/200. No usan `endpoint_of` porque el
//! usuario sale del extractor `AuthUser`, no del body.

use actix_web::web;

use crate::modules::auth::contracts::verify::{
    ConfirmInput, ConfirmOutput, RequestInput, RequestOutput,
};
use crate::modules::auth::services::verify::{self, EmailChannel, SmsChannel};
use crate::utils::auth::AuthUser;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

async fn email_request(
    me: AuthUser,
    b: web::Json<RequestInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <RequestInput as validator::Validate>::validate(&input)?;
    let out: RequestOutput = verify::request::<EmailChannel>(me.user_id, input).await?;
    Ok(res::status(201).json(out))
}

async fn email_confirm(
    me: AuthUser,
    b: web::Json<ConfirmInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <ConfirmInput as validator::Validate>::validate(&input)?;
    let out: ConfirmOutput = verify::confirm::<EmailChannel>(me.user_id, input).await?;
    Ok(res::status(200).json(out))
}

async fn phone_request(
    me: AuthUser,
    b: web::Json<RequestInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <RequestInput as validator::Validate>::validate(&input)?;
    let out: RequestOutput = verify::request::<SmsChannel>(me.user_id, input).await?;
    Ok(res::status(201).json(out))
}

async fn phone_confirm(
    me: AuthUser,
    b: web::Json<ConfirmInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <ConfirmInput as validator::Validate>::validate(&input)?;
    let out: ConfirmOutput = verify::confirm::<SmsChannel>(me.user_id, input).await?;
    Ok(res::status(200).json(out))
}

const REQUEST_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "VerifyRequestOutput",
        about: "Código generado y enviado por el canal (de mentira: va al log).",
        example: Some(r#"{"expires_in_secs": 900}"#),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
];

const CONFIRM_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "VerifyConfirmOutput",
        about: "Destino verificado y marcado en la cuenta.",
        example: Some(r#"{"verified": true}"#),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "El código no coincide, venció o la sesión no está activa (no se dice cuál).",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 429,
        schema: "ErrorEnvelope",
        about: "Se agotaron los 5 intentos de la ventana (15 min): el código se invalida y hay que pedir otro.",
        example: Some(r#"{"error":{"code":"TOO_MANY_REQUESTS","message":"Demasiados intentos"}}"#),
    },
];

/// Arma las cuatro entradas de verificación del registro único.
pub fn routes() -> Vec<Entry> {
    vec![
        (
            RouteSpec {
                method: Method::Post,
                path: "/verify/email/request",
                module: None,
                access: Access::Session,
                about: "Pide un código para el email",
                tag: "Auth",
                docs: Some(
                    "Genera un código de 6 dígitos, lo guarda hasheado (15 min) y lo manda por email de mentira (va al log, no hay SMTP real).",
                ),
                request: Some("VerifyRequestInput"),
                request_example: Some(r#"{"value": "juan@example.com"}"#),
                responses: REQUEST_RESPONSES,
            },
            web::post().to(email_request),
        ),
        (
            RouteSpec {
                method: Method::Post,
                path: "/verify/email/confirm",
                module: None,
                access: Access::Session,
                about: "Confirma el código del email",
                tag: "Auth",
                docs: Some(
                    "Compara el código por hash, marca el token usado y el email como verificado en la cuenta.",
                ),
                request: Some("VerifyConfirmInput"),
                request_example: Some(r#"{"code": "123456"}"#),
                responses: CONFIRM_RESPONSES,
            },
            web::post().to(email_confirm),
        ),
        (
            RouteSpec {
                method: Method::Post,
                path: "/verify/phone/request",
                module: None,
                access: Access::Session,
                about: "Pide un código para el teléfono",
                tag: "Auth",
                docs: Some(
                    "Genera un código de 6 dígitos, lo guarda hasheado (15 min) y lo manda por SMS de mentira (va al log, no hay proveedor real).",
                ),
                request: Some("VerifyRequestInput"),
                request_example: Some(r#"{"value": "+5493811234567"}"#),
                responses: REQUEST_RESPONSES,
            },
            web::post().to(phone_request),
        ),
        (
            RouteSpec {
                method: Method::Post,
                path: "/verify/phone/confirm",
                module: None,
                access: Access::Session,
                about: "Confirma el código del teléfono",
                tag: "Auth",
                docs: Some(
                    "Compara el código por hash, marca el token usado y el teléfono como verificado en la cuenta.",
                ),
                request: Some("VerifyConfirmInput"),
                request_example: Some(r#"{"code": "123456"}"#),
                responses: CONFIRM_RESPONSES,
            },
            web::post().to(phone_confirm),
        ),
    ]
}
