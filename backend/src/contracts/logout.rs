// TYPE: Contract
// ROLE: Contrato "desloguearse" — POST /logout con sesión.
// RESPONSIBILITY: Declarar I/O y acceso. El handler vive en
//                  handlers/logout.rs.
// MAIN OPERATION: (contrato).

use crate::http::{Access, Endpoint};

#[derive(serde::Serialize)]
pub struct Output {
    pub success: bool,
}

pub struct Logout;

impl Endpoint for Logout {
    const METHOD: &'static str = "POST";
    const PATH: &'static str = "/logout";
    const ACCESS: Access = Access::Session;
}
