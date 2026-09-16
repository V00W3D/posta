// TYPE: Functional
// ROLE: Conexión a PostgreSQL y estado compartido del servidor Axum.
// RESPONSIBILITY: Crear/verificar el pool de sqlx y exponer AppState a los handlers.
// MAIN OPERATION: init_pool(database_url) -> Result<PgPool, sqlx::Error>

use sqlx::postgres::{PgPool, PgPoolOptions};
use std::time::Duration;

/// Pool de conexiones compartido por todo el servidor.
pub async fn init_pool(database_url: &str) -> Result<PgPool, sqlx::Error> {
    PgPoolOptions::new()
        .max_connections(5)
        .acquire_timeout(Duration::from_secs(5))
        .connect(database_url)
        .await
}
