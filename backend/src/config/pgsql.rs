use std::sync::OnceLock;

use deadpool_postgres::{Config as PgConfig, Pool, Runtime};
use tokio_postgres::NoTls;

use super::Config;

static POOL: OnceLock<Pool> = OnceLock::new();

// Segundos de espera para crear y reciclar conexiones del pool.
const CONN_CREATE_SECS: u64 = 5;
const CONN_RECYCLE_SECS: u64 = 5;

#[derive(Debug, thiserror::Error)]
pub enum DbInitError {
    /// La URL no parsea como configuración de Postgres.
    #[error("parseo de DATABASE_URL falló")]
    Parse(#[source] tokio_postgres::Error),
    /// Deadpool no pudo armar el pool con esa configuración.
    #[error("creación del pool falló")]
    Pool(#[source] deadpool_postgres::CreatePoolError),
    /// No se pudo sacar una conexión (la base no responde o el pool se agotó).
    #[error("pool.get() falló, ¿Postgres está corriendo?")]
    Get(#[source] deadpool_postgres::PoolError),
    /// La conexión abre pero no responde al `SELECT 1` de prueba.
    #[error("SELECT 1 falló")]
    Select(#[source] tokio_postgres::Error),
}

/// Parsea `DATABASE_URL` una sola vez: la usan `init` y el banner de arranque.
pub fn parse_database_url(url: &str) -> Result<tokio_postgres::Config, tokio_postgres::Error> {
    url.parse()
}

/// Crea el pool y lo prueba con un `SELECT 1` real: `create_pool` es
/// perezoso y sin esa prueba un arranque diría éxito sin base.
pub async fn init(config: &Config) -> Result<(), DbInitError> {
    use deadpool_postgres::{PoolConfig, Timeouts};
    use std::time::Duration;

    let pg_cfg: tokio_postgres::Config =
        parse_database_url(&config.database_url).map_err(DbInitError::Parse)?;
    let host = match pg_cfg.get_hosts().first() {
        Some(tokio_postgres::config::Host::Tcp(s)) => Some(s.clone()),
        Some(_) => panic!("socket Unix no soportado, usá host TCP"),
        None => None,
    };
    let dead = PgConfig {
        host,
        port: pg_cfg.get_ports().first().copied(),
        user: pg_cfg.get_user().map(|s| s.to_string()),
        password: pg_cfg
            .get_password()
            .map(|p| String::from_utf8_lossy(p).to_string()),
        dbname: pg_cfg.get_dbname().map(|s| s.to_string()),
        pool: Some(PoolConfig {
            max_size: config.pool_max as usize,
            timeouts: Timeouts {
                wait: Some(Duration::from_secs(config.pool_timeout_secs)),
                create: Some(Duration::from_secs(CONN_CREATE_SECS)),
                recycle: Some(Duration::from_secs(CONN_RECYCLE_SECS)),
            },
            ..Default::default()
        }),
        ..Default::default()
    };
    let pool = dead
        .create_pool(Some(Runtime::Tokio1), NoTls)
        .map_err(DbInitError::Pool)?;
    let client = pool.get().await.map_err(DbInitError::Get)?;
    client
        .simple_query(
            r#"
        SELECT 1
        "#,
        )
        .await
        .map_err(DbInitError::Select)?;
    if POOL.set(pool).is_err() {
        tracing::warn!("pool ya inicializado, se conserva el primero");
    }
    Ok(())
}

/// Devuelve el pool global si `init()` ya corrió (`None` si no: bug de arranque).
pub fn try_pool() -> Option<&'static Pool> {
    POOL.get()
}

/// Devuelve el pool global. Panica si `init()` no corrió antes.
///
/// # Panics
///
/// Panica cuando se usa antes de `init()`: es un bug de arranque, nunca un
/// error de runtime. Los handlers van por `db::cliente`, que devuelve 503.
pub fn pool() -> &'static Pool {
    try_pool().expect("pgsql::init() antes de usar la base")
}
