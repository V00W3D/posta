// TYPE: Contract
// ROLE: Contrato "loguearse" — POST /login público.
// RESPONSIBILITY: Declarar I/O y acceso. El negocio vive en
//                  handlers/login.rs.
// MAIN OPERATION: (contrato).

use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::http::{Access, Endpoint};

#[derive(Deserialize, Serialize, Validate)]
pub struct Input {
    #[validate(email)]
    pub email: String,
    #[validate(length(min = 8))]
    pub password: String,
    pub device_fingerprint: Option<String>,
    pub user_agent: Option<String>,
    #[serde(default)]
    pub remember_me: bool,
}

#[derive(serde::Serialize)]
pub struct Output {
    pub token: String,
    pub user_id: uuid::Uuid,
    pub username: String,
}

pub struct Login;

impl Endpoint for Login {
    const METHOD: &'static str = "POST";
    const PATH: &'static str = "/login";
    const ACCESS: Access = Access::Public;
}
