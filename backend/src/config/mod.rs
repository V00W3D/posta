pub mod http;
pub mod pgsql;

/// Configuración completa del backend, cargada una vez en `serve()`.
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

/// Lee `CARGO_MODE` en forma estricta (fail closed): solo `dev` habilita el
/// modo desarrollo. Ausente, `prod` o `production` dan `false` (prod). Cual
/// valor raro paniquea en arranque en vez de adivinar un modo.
fn dev_mode() -> bool {
    match std::env::var("CARGO_MODE") {
        Err(_) => false,
        Ok(v) if v == "dev" => true,
        Ok(v) if v == "prod" || v == "production" => false,
        Ok(v) => panic!("CARGO_MODE={v} inválido (usá dev|prod)"),
    }
}

fn optional_u32(key: &str, default: u32) -> u32 {
    match std::env::var(key) {
        Ok(v) => v
            .parse()
            .unwrap_or_else(|_| panic!("{key}={v} no es número")),
        Err(_) => default,
    }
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
    /// `Secure` en la cookie de refresh (default false en dev http).
    pub cookie_secure: bool,
    /// Modo desarrollo explícito (`CARGO_MODE=dev`); todo bypass de auth lo
    /// exige y el banner lo grita. Fail closed ante valor raro.
    pub is_dev: bool,
    /// Dir del modelo Whisper (`VOZ_MODEL`); sin él la voz responde 503.
    pub voz_model: Option<String>,
    /// Corre `seed.sql` tras migrar solo con `POSTA_SEED=1`.
    pub seed: bool,
    /// Filtro de logs (`RUST_LOG`); default P5 sin redeploy.
    pub log_filter: String,
}

/// Default del filtro de logs (P5): info general, warn en actix/pg.
pub const DEFAULT_LOG_FILTER: &str =
    "info,actix_server=warn,actix_http=warn,tokio_postgres=warn";

/// Orígenes locales por defecto (frontend en 1420). Fuente única.
pub const DEFAULT_ORIGINS: [&str; 2] = ["http://localhost:1420", "http://127.0.0.1:1420"];

impl Config {
    pub fn load() -> Self {
        let cors_origins = std::env::var("CORS_ORIGINS")
            .map(|v| {
                v.split(',')
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect()
            })
            .unwrap_or_else(|_| DEFAULT_ORIGINS.iter().map(|s| s.to_string()).collect());
        Self {
            database_url: required("DATABASE_URL"),
            bind_addr: optional("BIND_ADDR", "127.0.0.1:8080"),
            pool_max: optional_u32("POOL_MAX", 5),
            pool_timeout_secs: u64::from(optional_u32("POOL_TIMEOUT_SECS", 5)),
            cors_origins,
            cookie_secure: std::env::var("COOKIE_SECURE")
                .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
                .unwrap_or(false),
            is_dev: dev_mode(),
            voz_model: std::env::var("VOZ_MODEL").ok().filter(|v| !v.is_empty()),
            seed: std::env::var("POSTA_SEED").as_deref() == Ok("1"),
            log_filter: optional("RUST_LOG", DEFAULT_LOG_FILTER),
        }
    }

    /// Filtro de logs sin cargar toda la `Config` (para `main`, antes del
    /// banner: evita exigir `DATABASE_URL` solo para loguear).
    pub fn log_filter() -> String {
        optional("RUST_LOG", DEFAULT_LOG_FILTER)
    }

    /// Modo dev sin cargar toda la `Config` (para `main`: JSON en prod,
    /// legible en dev). Misma regla fail closed que `dev_mode`.
    pub fn dev_mode_now() -> bool {
        dev_mode()
    }

    /// Detalle `debug` pedido en `RUST_LOG` (para el reporte de arranque).
    pub fn log_quiere_debug() -> bool {
        std::env::var("RUST_LOG")
            .map(|v| v.contains("debug"))
            .unwrap_or(false)
    }

    /// CORS abierto a todo (`*` entre los orígenes): solo aceptable en dev.
    pub fn cors_abierto(&self) -> bool {
        self.cors_origins.iter().any(|o| o == "*")
    }

    /// Origen permitido para handshakes que el CORS no cubre (websocket):
    /// sin Origin (no-navegador) pasa; con Origin debe estar en la allowlist
    /// salvo modo abierto. Misma lista que el CORS, una sola fuente.
    pub fn origen_permitido(&self, origin: Option<&str>) -> bool {
        match origin {
            None => true,
            Some(o) => self.cors_abierto() || self.cors_origins.iter().any(|l| l == o),
        }
    }

    /// El bind escucha fuera de loopback (expuesto a la red, no solo local).
    pub fn bind_no_local(&self) -> bool {
        let host = self
            .bind_addr
            .rsplit_once(':')
            .map(|(h, _)| h.trim_matches(['[', ']']))
            .unwrap_or(&self.bind_addr);
        !(host == "127.0.0.1"
            || host == "localhost"
            || host == "::1"
            || host.starts_with("127."))
    }
}
