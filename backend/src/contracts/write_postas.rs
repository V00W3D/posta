// TYPE: Contract
// ROLE: Contrato "publicar posta" — POST /postas con sesión, 201.
// RESPONSIBILITY: Declarar I/O y acceso. El negocio vive en
//                  handlers/write_postas.rs.
// MAIN OPERATION: (contrato).

use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::http::{Access, Endpoint};

#[derive(Debug, Deserialize, Serialize, Validate)]
pub struct CreatePostaInput {
    pub categoria: String,
    #[validate(length(min = 3, max = 120, message = "titulo debe tener entre 3 y 120 caracteres"))]
    pub titulo: String,
    #[serde(default)]
    #[validate(length(max = 2000, message = "cuerpo no puede superar 2000 caracteres"))]
    pub cuerpo: String,
    pub tag: Option<String>,
    pub foto: Option<String>,
    pub lat: Option<f64>,
    pub lng: Option<f64>,
    pub zone: Option<String>,
    pub regla_resolucion: Option<String>,
}

pub struct CreatePosta;

impl Endpoint for CreatePosta {
    const METHOD: &'static str = "POST";
    const PATH: &'static str = "/postas";
    const ACCESS: Access = Access::Session;
}
