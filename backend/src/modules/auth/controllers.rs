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
    const ABOUT: &'static str = "Crea una cuenta y emite su sesión inicial";
    const TAG: &'static str = "Auth";
    const DOCS: Option<&'static str> = Some(
        "Crea usuario, nombres, dispositivo y sesión en una transacción: todo o nada. El token se exhibe una sola vez.",
    );
    const REQUEST: Option<&'static str> = Some("RegisterInput");
    const REQUEST_EXAMPLE: Option<&'static str> = Some(
        r#"{
  "username": "juan_perez",
  "email": "juan@example.com",
  "password": "clave1234",
  "first_name": "Juan",
  "middle_names": [],
  "last_names": ["Perez"]
}"#,
    );
    const SUCCESS_SCHEMA: &'static str = "RegisterOutput";
    const SUCCESS_ABOUT: &'static str = "Cuenta creada; el token abre la sesión inicial (30 días).";
    const SUCCESS_EXAMPLE: Option<&'static str> = Some(
        r#"{
  "token": "ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12",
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
