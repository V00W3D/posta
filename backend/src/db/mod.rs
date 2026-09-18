// TYPE: Functional
// ROLE: Capa de acceso a datos — pool global y builders sin macros.
// RESPONSIBILITY: POOL global, queries sobre el pool (query.rs),
//                  transacciones (tx.rs) y require_affected(). Reexporta
//                  todo para paths cortos: `crate::db::{Db, Tx}`.
// DEFINES: POOL, require_affected. Reexporta Db, Q, V, Tx, TQ, TQV.

pub mod query;
pub mod tx;

pub use query::{Db, Q, V};
pub use tx::{TQ, TQV, Tx};

use std::sync::LazyLock;
use std::time::Duration;

use sqlx::{PgPool, postgres::PgPoolOptions};

use crate::config;
use crate::error::AppError;

/// Pool global de conexiones. Se usa como `db::POOL`, nunca se pasa.
pub static POOL: LazyLock<PgPool> = LazyLock::new(|| {
    let url = config::required("DATABASE_URL");
    tokio::runtime::Handle::current()
        .block_on(
            PgPoolOptions::new()
                .max_connections(5)
                .acquire_timeout(Duration::from_secs(5))
                .connect(&url),
        )
        .expect("Failed to connect to PostgreSQL database")
});

/// Un UPDATE/DELETE que no tocó filas es 404 (id inexistente o inactivo).
pub fn require_affected(affected: u64) -> Result<(), AppError> {
    if affected == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}
