// TYPE: Contract
// ROLE: Contrato de salud — GET / público.
// RESPONSIBILITY: Declarar la forma del JSON de / (objeto plano, excepción
//                  documentada al sobre {data}: los monitores esperan esto).
// DEFINES: Health, DbHealth.

use serde::Serialize;

#[derive(Serialize)]
pub struct Health {
    pub status: &'static str,
    pub service: &'static str,
    pub version: &'static str,
    pub uptime_s: u64,
    pub db: DbHealth,
}

#[derive(Serialize)]
pub struct DbHealth {
    pub status: &'static str,
    pub latency_ms: Option<u64>,
    pub error: Option<String>,
}
