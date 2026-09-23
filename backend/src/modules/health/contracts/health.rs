// TYPE: Contract
// ROLE: Contrato de salud — GET / público.
// RESPONSIBILITY: Declarar la forma del JSON de / (objeto plano, excepción
//                  documentada al sobre {data}: los monitores esperan esto).
// DEFINES: Health, DbHealth.

use serde::Serialize;

use utoipa::ToSchema;

#[derive(Serialize, ToSchema)]
pub struct Health {
    #[schema(value_type = String)]
    pub status: &'static str,
    #[schema(value_type = String)]
    pub service: &'static str,
    #[schema(value_type = String)]
    pub version: &'static str,
    pub uptime_s: u64,
    pub db: DbHealth,
}

#[derive(Serialize, ToSchema)]
pub struct DbHealth {
    #[schema(value_type = String)]
    pub status: &'static str,
    pub latency_ms: Option<u64>,
    pub error: Option<String>,
}
