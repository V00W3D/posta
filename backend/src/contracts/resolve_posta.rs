// TYPE: Contract
// ROLE: Contrato "resolver posta" — PATCH /postas/:id/resolver con sesión.
// RESPONSIBILITY: Declarar método, ruta y acceso. Recibe Path, no body.
//                  El handler vive en handlers/resolve_posta.rs.
// MAIN OPERATION: (contrato).

use crate::http::{Access, Endpoint};

pub struct ResolvePosta;

impl Endpoint for ResolvePosta {
    const METHOD: &'static str = "PATCH";
    const PATH: &'static str = "/postas/{id}/resolver";
    const ACCESS: Access = Access::Session;
}
