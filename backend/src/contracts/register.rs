// TYPE: Contract
// ROLE: Contrato "registrarse" — POST /register público.
// RESPONSIBILITY: Declarar I/O y acceso. El negocio vive en
//                  handlers/register.rs.
// MAIN OPERATION: (contrato).

use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::http::{Access, Endpoint};

#[derive(Deserialize, Serialize, Validate)]
pub struct Input {
    #[validate(length(min = 3, max = 30))]
    pub username: String,
    #[validate(email)]
    pub email: String,
    #[validate(length(min = 8))]
    pub password: String,
    #[validate(length(min = 1, max = 100))]
    pub first_name: String,
    #[serde(default)]
    pub middle_names: Vec<String>,
    #[validate(length(min = 1))]
    pub last_names: Vec<String>,
    #[validate(length(min = 2, max = 2))]
    pub nationality_iso2: String,
}

#[derive(serde::Serialize)]
pub struct Output {
    pub token: String,
    pub user_id: uuid::Uuid,
}

pub struct Register;

impl Endpoint for Register {
    const METHOD: &'static str = "POST";
    const PATH: &'static str = "/register";
    const ACCESS: Access = Access::Public;
}
