// TYPE: Contract
// ROLE: Contratos "leer postas" — GET lista + GET una, públicos.
// RESPONSIBILITY: Declarar I/O y acceso de ListPostas y FindPosta.
//                  Los handlers viven en handlers/read_postas.rs.
// MAIN OPERATION: (contratos).

use serde::Deserialize;

use crate::http::{Access, Endpoint};

pub struct ListPostas;

impl Endpoint for ListPostas {
    const METHOD: &'static str = "GET";
    const PATH: &'static str = "/postas";
    const ACCESS: Access = Access::Public;
}

pub struct FindPosta;

impl Endpoint for FindPosta {
    const METHOD: &'static str = "GET";
    const PATH: &'static str = "/postas/{id}";
    const ACCESS: Access = Access::Public;
}

#[derive(Debug, Deserialize)]
pub struct Params {
    pub q: Option<String>,
    pub zone: Option<String>,
    pub categoria: Option<String>,
}
