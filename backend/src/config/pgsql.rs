// TYPE: Configuration/Infrastructure
// ROLE: Conexión y Pool de PostgreSQL.
// RESPONSIBILITY: Inicializar y exponer el pool global de conexiones a la base de datos.
// MAIN OPERATION: POOL global (LazyLock<PgPool>).

use sqlx::postgres::{PgPool, PgPoolOptions};
pub use sqlx::Postgres;
use std::sync::LazyLock;
use std::time::Duration;

/// Pool global de conexiones a la base de datos PostgreSQL.
pub static POOL: LazyLock<PgPool> = LazyLock::new(|| {
    let url = crate::utils::env::required("DATABASE_URL");
    tokio::runtime::Handle::current()
        .block_on(
            PgPoolOptions::new()
                .max_connections(5)
                .acquire_timeout(Duration::from_secs(5))
                .connect(&url),
        )
        .expect("Failed to connect to PostgreSQL database")
});
