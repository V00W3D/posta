// TYPE: Contract
// ROLE: Contrato "ver catálogo" — GET /categorias público.
// RESPONSIBILITY: Declarar I/O y acceso del catálogo (única fuente de
//                  verdad del dominio). El handler vive en
//                  handlers/categories.rs.
// MAIN OPERATION: (contrato).

use serde::Serialize;
use uuid::Uuid;

use crate::http::{Access, Endpoint};

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct CategoryOut {
    pub id: Uuid,
    pub slug: String,
    pub label_es: String,
    pub label_en: String,
    pub accent_hex: String,
    pub icon: String,
    pub sort_order: i16,
}

pub struct ListCategories;

impl Endpoint for ListCategories {
    const METHOD: &'static str = "GET";
    const PATH: &'static str = "/categorias";
    const ACCESS: Access = Access::Public;
}
