//! Controlador de login: declara `POST /login` en el registro único.
//! Solo declara; valida el contrato, ejecuta el service y responde 201.
//! El User-Agent viaja como header (no es parte del contrato): el service lo
//! usa para el fingerprint del dispositivo web.

use actix_web::{HttpRequest, web};

use crate::modules::auth::contracts::login::Input;
use crate::modules::auth::services::login;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{DocResponse, Entry, Method};

/// Declara `POST /login` en el registro único.
pub struct Login;

async fn handler(req: HttpRequest, b: web::Json<Input>) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <Input as validator::Validate>::validate(&input)?;
    let ua = req
        .headers()
        .get("user-agent")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("unknown")
        .to_string();
    Ok(res::status(201).json(login::execute(input, ua).await?))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "LoginOutput",
        about: "Sesión abierta; el token dura 30 días.",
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
        about: "Más de 5 fallos para la misma identidad en 15 minutos; reintentar tras `Retry-After` (segundos). Solo cuentan los fallos: el acierto limpia el cupo.",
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
            about: "Abre una sesión de 30 días con username o email más clave",
            tag: "Auth",
            docs: Some(
                "Busca la cuenta por username o email, verifica la clave con Argon2 y abre una sesión web de 30 días (el trigger rota la anterior del mismo dispositivo). Si la cuenta no existe, iguala tiempos contra un hash dummy y responde 401 igual.",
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
