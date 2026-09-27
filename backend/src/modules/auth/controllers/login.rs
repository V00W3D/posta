//! Controlador de login: declara `POST /login` en el registro único.
//! Solo declara; valida el contrato, ejecuta el service y responde 201.
//! El User-Agent viaja como header (no es parte del contrato): el service lo
//! usa para el fingerprint del dispositivo web.

use actix_web::{HttpRequest, web};

use crate::modules::auth::contracts::login::Input;
use crate::modules::auth::services::login;
use crate::modules::auth::users::RefreshTokens;
use crate::utils::config;
use crate::utils::error::AppError;
use crate::utils::routes::{DocResponse, Entry, Method};

/// Declara `POST /login` en el registro único.
pub struct Login;

async fn handler(
    req: HttpRequest,
    b: web::Json<Input>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <Input as validator::Validate>::validate(&input)?;
    let ua = req
        .headers()
        .get("user-agent")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("unknown")
        .to_string();
    let (out, refresh_raw, _) = login::execute(input, ua, &login::ip_de(&req)).await?;
    let cfg = config::get();
    Ok(actix_web::HttpResponse::Created()
        .insert_header((
            "set-cookie",
            RefreshTokens::set_cookie(&refresh_raw, cfg.cookie_secure),
        ))
        .json(out))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "LoginOutput",
        about: "Sesión abierta; access de 15 min + `Set-Cookie` con refresh de 30 días.",
        example: Some(
            r#"{
  "token": "ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "username": "juan_perez"
}"#,
        ),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Identidad inexistente o clave incorrecta (el mensaje no dice cuál).",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 429,
        schema: "ErrorEnvelope",
        about: "Más de 5 fallos para la misma identidad o IP en 15 minutos; reintentar tras `Retry-After` (segundos). Solo cuentan los fallos: el acierto limpia ambos cupos.",
        example: Some(r#"{"error":{"code":"TOO_MANY_REQUESTS","message":"Demasiados intentos"}}"#),
    },
];

/// Arma la entrada de `POST /login`: valida, ejecuta y responde 201.
/// El handler lee el header User-Agent, por eso no usa `endpoint_of`.
pub fn route() -> Entry {
    (
        crate::utils::routes::RouteSpec {
            method: Method::Post,
            path: "/login",
            module: None,
            access: crate::utils::routes::Access::Public,
            about: "Abre una sesión de 15 min con username o email más clave",
            tag: "Auth",
            docs: Some(
                "Busca la cuenta por username o email, verifica la clave con Argon2 y abre una sesión web de 15 minutos (el trigger rota la anterior del mismo dispositivo) más un refresh de 30 días en cookie `posta_rt` (familia nueva). Si la cuenta no existe, iguala tiempos contra un hash dummy y responde 401 igual.",
            ),
            request: Some("LoginInput"),
            request_example: Some(
                r#"{
  "identity": "juan_perez",
  "password": "clave1234"
}"#,
            ),
            responses: RESPONSES,
        },
        actix_web::web::post().to(handler),
    )
}
