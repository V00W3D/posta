// TYPE: Contract
// ROLE: Contrato Register — POST /register (público).
// RESPONSIBILITY: Solo I/O con validator. Sin http::Access.
// DEFINES: Input, Output.

use serde::{Deserialize, Serialize};
use validator::Validate;

#[derive(Deserialize, Serialize, Validate, Debug)]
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

#[derive(Serialize, Debug)]
pub struct Output {
    pub token: String,
    pub user_id: uuid::Uuid,
}
