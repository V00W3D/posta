//! Controlador de registro: declara `POST /register` en el registro único.
//! Solo declara; valida el contrato, ejecuta el service y responde 201 con
//! `Location: /admin/users/{id}` (aditivo, el cuerpo no cambia).

use actix_web::web;

use crate::modules::auth::contracts::{Input, Output};
use crate::modules::auth::services;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{DocResponse, Entry, Method, RouteSpec, public};

/// Crea la cuenta y responde 201 con `Location` al recurso del usuario.
async fn handler(b: web::Json<Input>) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <Input as validator::Validate>::validate(&input)?;
    let out: Output = services::execute(input).await?;
    let location = format!("/admin/users/{}", out.user_id);
    let mut res = res::status(201).json(out);
    res.headers_mut().insert(
        actix_web::http::header::LOCATION,
        location
            .parse()
            .map_err(|e| AppError::internal(format!("location: {e}")))?,
    );
    Ok(res)
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "RegisterOutput",
        about: "Cuenta creada; el cliente pide el token con POST /login. Trae `Location: /admin/users/{id}`.",
        example: Some(
            r#"{
  "user_id": "123e4567-e89b-12d3-a456-426614174000"
}"#,
        ),
    },
    DocResponse {
        code: 409,
        schema: "ErrorEnvelope",
        about: "El username o el email ya pertenecen a otra cuenta.",
        example: Some(
            r#"{"error":{"code":"CONFLICT","message":"Conflicto: El username ya existe"}}"#,
        ),
    },
];

/// Declara `POST /register` en el registro único (acceso público).
pub struct Register;

impl Register {
    /// Documentación del endpoint para el registro único.
    pub const ABOUT: &'static str = "Crea una cuenta (sin sesión)";
}

/// Arma la entrada de `POST /register`: valida, ejecuta y responde 201 con `Location`.
/// El handler lee solo el body, por eso no usa `endpoint_of`.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/register",
            module: None,
            access: public,
            about: Register::ABOUT,
            tag: "Auth",
            docs: Some(
                "Crea usuario y nombres en una transacción: todo o nada. No emite token: el cliente pide la sesión con POST /login.",
            ),
            request: Some("RegisterInput"),
            request_example: Some(
                r#"{
  "username": "juan_perez",
  "email": "juan@example.com",
  "password": "Clave1234!",
  "first_name": "Juan",
  "middle_names": [],
  "last_names": ["Perez"],
  "phone": "+54 381 1234567",
  "sex": "otro"
}"#,
            ),
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}
