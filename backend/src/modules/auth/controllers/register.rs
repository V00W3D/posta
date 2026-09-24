//! Controlador de registro: declara `POST /register` en el registro único.
//! Solo declara; valida el contrato, ejecuta el service y responde 201.

use crate::modules::auth::contracts::{Input, Output};
use crate::modules::auth::services;
use crate::utils::error::AppError;
use crate::utils::routes::{Access, Endpoint, ErrorCase, Method, post, public};

/// Declara `POST /register` en el registro único.
pub struct Register;

impl Endpoint for Register {
    type Input = Input;
    type Output = Output;
    const METHOD: Method = post;
    const ACCESS: Access = public;
    const ABOUT: &'static str = "Crea una cuenta (sin sesión)";
    const TAG: &'static str = "Auth";
    const DOCS: Option<&'static str> = Some(
        "Crea usuario y nombres en una transacción: todo o nada. No emite token: el cliente pide la sesión con POST /login.",
    );
    const REQUEST: Option<&'static str> = Some("RegisterInput");
    const REQUEST_EXAMPLE: Option<&'static str> = Some(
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
    );
    const SUCCESS_SCHEMA: &'static str = "RegisterOutput";
    const SUCCESS_ABOUT: &'static str = "Cuenta creada; el cliente pide el token con POST /login.";
    const SUCCESS_EXAMPLE: Option<&'static str> = Some(
        r#"{
  "user_id": "123e4567-e89b-12d3-a456-426614174000"
}"#,
    );
    const ERRORS: &'static [ErrorCase] = &[ErrorCase {
        code: 409,
        about: "El username o el email ya pertenecen a otra cuenta.",
        example: Some(
            r#"{"error":{"code":"CONFLICT","message":"Conflicto: El username ya existe"}}"#,
        ),
    }];
    async fn execute(input: Input) -> Result<Output, AppError> {
        services::execute(input).await
    }
}
