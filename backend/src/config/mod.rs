// TYPE: Functional
// ROLE: Configuración + arranque nativo (actix + postgres) que consume utils/*.
// RESPONSIBILITY: Exponer Config/load y los inicializadores http.rs (actix+rutas)
//                  y pgsql.rs (pool tokio-postgres). Nativo, sin ceremonia.
// DEFINES: Config.

pub mod http;
pub mod pgsql;

/// Lee una variable de entorno que DEBE existir. Si falta, paniquea con mensaje claro.
///
/// ```ignore
/// let db_url = required("DATABASE_URL");
/// ```
fn required(key: &str) -> String {
    std::env::var(key).unwrap_or_else(|_| panic!("{key} debe estar definida en .env"))
}

/// Lee una variable de entorno con valor por defecto.
///
/// ```ignore
/// let addr = optional("BIND_ADDR", "127.0.0.1:8080");
/// ```
fn optional(key: &str, default: &str) -> String {
    std::env::var(key).unwrap_or_else(|_| default.to_string())
}

fn optional_u32(key: &str, default: u32) -> u32 {
    std::env::var(key)
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(default)
}

/// Configuración completa del backend, cargada una vez en serve().
#[derive(Debug, Clone)]
pub struct Config {
    pub database_url: String,
    pub bind_addr: String,
    pub pool_max: u32,
    pub pool_timeout_secs: u64,
    /// Orígenes CORS permitidos (coma-separados en CORS_ORIGINS).
    pub cors_origins: Vec<String>,
}

impl Config {
    pub fn load() -> Self {
        let cors_origins = std::env::var("CORS_ORIGINS")
            .map(|v| {
                v.split(',')
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_else(|_| {
                vec![
                    "http://localhost:1420".to_string(),
                    "http://127.0.0.1:1420".to_string(),
                ]
            });
        Self {
            database_url: required("DATABASE_URL"),
            bind_addr: optional("BIND_ADDR", "127.0.0.1:8080"),
            pool_max: optional_u32("POOL_MAX", 5),
            pool_timeout_secs: u64::from(optional_u32("POOL_TIMEOUT_SECS", 5)),
            cors_origins,
        }
    }
}
