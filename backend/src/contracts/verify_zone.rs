// TYPE: Contract
// ROLE: Contrato "verificar zona" — GET /zona/verificar público.
// RESPONSIBILITY: Declarar I/O y acceso. El handler vive en
//                  handlers/verify_zone.rs.
// MAIN OPERATION: (contrato).

use serde::{Deserialize, Serialize};

use crate::http::{Access, Endpoint};

pub struct VerifyZone;

impl Endpoint for VerifyZone {
    const METHOD: &'static str = "GET";
    const PATH: &'static str = "/zona/verificar";
    const ACCESS: Access = Access::Public;
}

#[derive(Debug, Deserialize)]
pub struct Params {
    pub lat: f64,
    pub lng: f64,
}

#[derive(Serialize)]
pub struct Output {
    pub dentro: bool,
    pub zona: Option<String>,
}
