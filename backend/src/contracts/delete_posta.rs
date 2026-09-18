// TYPE: Contract
// ROLE: Contrato "borrar posta" — DELETE /postas/:id con sesión.
// RESPONSIBILITY: Declarar método, ruta y acceso. Recibe Path, no body.
//                  El handler vive en handlers/delete_posta.rs.
// MAIN OPERATION: (contrato).

use crate::http::{Access, Endpoint};

pub struct DeletePosta;

impl Endpoint for DeletePosta {
    const METHOD: &'static str = "DELETE";
    const PATH: &'static str = "/postas/{id}";
    const ACCESS: Access = Access::Session;
}
