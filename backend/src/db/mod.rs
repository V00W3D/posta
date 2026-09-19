// TYPE: Functional
// ROLE: Capa de acceso a datos — pool global y builders sin macros.
// RESPONSIBILITY: POOL global (inicializado con init() al arrancar, nunca
//                  con block_on), queries sobre el pool (query.rs),
//                  transacciones (tx.rs) y require_affected(). Reexporta
//                  todo para paths cortos: `crate::db::{Db, Tx}`.
// DEFINES: POOL, init(), pool(), require_affected. Reexporta Db, Q, V, Tx, TQ, TQV.

pub mod query;
pub mod tx;

pub use query::{Db, Q, V};
pub use tx::{TQ, TQV, Tx};

use std::sync::OnceLock;
use std::time::Duration;

use sqlx::{PgPool, postgres::PgPoolOptions};

use crate::config::Config;
use crate::error::AppError;

static POOL: OnceLock<PgPool> = OnceLock::new();

/// Conecta el pool global. Llamar una vez desde serve() antes de escuchar.
/// Devuelve Err con mensaje si la DB no responde (nunca paniquea).
pub async fn init(config: &Config) -> Result<(), AppError> {
    let pool = PgPoolOptions::new()
        .max_connections(config.pool_max)
        .acquire_timeout(Duration::from_secs(config.pool_timeout_secs))
        .connect(&config.database_url)
        .await
        .map_err(AppError::from)?;
    // Si ya estaba inicializado (tests), se conserva el primero.
    let _ = POOL.set(pool);
    Ok(())
}

/// Pool global. Paniquea solo si se usa antes de init() = bug de arranque,
/// nunca un error de runtime.
pub(crate) fn pool() -> &'static PgPool {
    POOL.get().expect("db::init() no fue llamado antes de usar el pool")
}

/// Un UPDATE/DELETE que no tocó filas es 404 (id inexistente o inactivo).
pub fn require_affected(affected: u64) -> Result<(), AppError> {
    if affected == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}
