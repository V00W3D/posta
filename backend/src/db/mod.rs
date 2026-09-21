// TYPE: Functional
// ROLE: Pool deadpool-postgres — sin let client.
// RESPONSIBILITY: init() y pool() para db::query() directo.
// MAIN OPERATION: init(), pool().

pub mod query;
pub mod sql;

pub use query::{execute, query, query_one, query_opt};

use std::sync::OnceLock;

use deadpool_postgres::{Config as PgConfig, Pool, Runtime};
use tokio_postgres::NoTls;

use crate::config::Config;
use crate::error::AppError;

static POOL: OnceLock<Pool> = OnceLock::new();

#[derive(Debug, thiserror::Error)]
pub enum DbInitError {
    #[error("parseo de DATABASE_URL falló")]
    Parse(#[source] tokio_postgres::Error),
    #[error("creación del pool falló")]
    Pool(#[source] deadpool_postgres::CreatePoolError),
    #[error("pool.get() falló, ¿Postgres está corriendo?")]
    Get(#[source] deadpool_postgres::PoolError),
    #[error("SELECT 1 falló")]
    Select(#[source] tokio_postgres::Error),
}

pub async fn init(config: &Config) -> Result<(), DbInitError> {
    use deadpool_postgres::{PoolConfig, Timeouts};
    use std::time::Duration;

    let pg_cfg: tokio_postgres::Config = config.database_url.parse().map_err(DbInitError::Parse)?;
    let mut dead = PgConfig::default();
    dead.host = pg_cfg.get_hosts().first().map(|h| match h { tokio_postgres::config::Host::Tcp(s) => s.clone(), _ => "localhost".to_string() });
    dead.port = pg_cfg.get_ports().first().copied();
    dead.user = pg_cfg.get_user().map(|s| s.to_string());
    dead.password = pg_cfg.get_password().map(|p| String::from_utf8_lossy(p).to_string());
    dead.dbname = pg_cfg.get_dbname().map(|s| s.to_string());
    dead.pool = Some(PoolConfig {
        max_size: config.pool_max as usize,
        timeouts: Timeouts {
            wait: Some(Duration::from_secs(config.pool_timeout_secs)),
            create: Some(Duration::from_secs(5)),
            recycle: Some(Duration::from_secs(5)),
        },
        ..Default::default()
    });
    let pool = dead.create_pool(Some(Runtime::Tokio1), NoTls).map_err(DbInitError::Pool)?;
    let client = pool.get().await.map_err(DbInitError::Get)?;
    client.simple_query("SELECT 1").await.map_err(DbInitError::Select)?;
    let _ = POOL.set(pool);
    Ok(())
}

pub fn pool() -> &'static Pool {
    POOL.get().expect("db::init() antes de usar pool")
}

pub fn require_affected(n: u64) -> Result<(), AppError> {
    if n == 0 { return Err(AppError::NotFound); }
    Ok(())
}
