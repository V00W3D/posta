// TYPE: Contract
// ROLE: Contrato de salud — GET / público.
// RESPONSIBILITY: Declarar la forma del JSON de / (objeto plano, excepción
//                  documentada al sobre {data}: los monitores esperan esto).
// DEFINES: Health, DbHealth.

use serde::Serialize;

use utoipa::ToSchema;

/// Estado del servicio y la base. Objeto plano para monitores.
#[derive(Serialize, ToSchema)]
pub struct Health {
    /// Estado general: `ok`, o `degraded` si la base falla.
    #[schema(value_type = String)]
    pub status: &'static str,
    /// Nombre del servicio (`posta-backend`).
    #[schema(value_type = String)]
    pub service: &'static str,
    /// Versión del binario.
    #[schema(value_type = String)]
    pub version: &'static str,
    /// Segundos desde el arranque.
    pub uptime_s: u64,
    /// Estado de la base de datos.
    pub db: DbHealth,
}

/// Resultado del chequeo periódico (`SELECT 1` con 2 segundos de espera).
#[derive(Serialize, ToSchema)]
pub struct DbHealth {
    /// `ok`, o `error` si el chequeo falló.
    #[schema(value_type = String)]
    pub status: &'static str,
    /// Milisegundos que tardó el chequeo; ausente si falló.
    pub latency_ms: Option<u64>,
    /// Categoría del fallo (`timeout` o `error`); ausente si salió bien.
    pub error: Option<String>,
}
