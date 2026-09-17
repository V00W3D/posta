// TYPE: Functional
// ROLE: Capa de acceso a datos — pool global + macro de queries.
// RESPONSibility: Exponer POOL como constante y q!() para ejecutar SQL sin ceremonia.
// DEFINES: POOL (PgPool estático), q!(), q_as!(), x!() macros.

use sqlx::postgres::{PgPool, PgPoolOptions};
use std::sync::LazyLock;
use std::time::Duration;

/// Pool global — se inicializa una vez, se usa en cualquier parte con `db::POOL`.
pub static POOL: LazyLock<PgPool> = LazyLock::new(|| {
    let url = crate::env::required("DATABASE_URL");
    tokio::runtime::Handle::current()
        .block_on(
            PgPoolOptions::new()
                .max_connections(5)
                .acquire_timeout(Duration::from_secs(5))
                .connect(&url),
        )
        .expect("No se pudo conectar a la DB")
});

/// Inicializar pool (para tests o setup manual).
pub async fn init_pool(database_url: &str) -> Result<PgPool, sqlx::Error> {
    PgPoolOptions::new()
        .max_connections(5)
        .acquire_timeout(Duration::from_secs(5))
        .connect(database_url)
        .await
}

/// Ejecutar una query y devolver todas las filas como `Vec<T>`.
///
/// ```ignore
/// let users = q!("SELECT * FROM users WHERE email = $1", [email])?;
/// let user = q!("SELECT * FROM users WHERE id = $1 LIMIT 1", [id])?.into_iter().next();
/// ```
#[macro_export]
macro_rules! q {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_all(&*$crate::db::POOL)
            .await
            .map_err($crate::error::AppError::from)
    }};
}

/// Igual que `q!()` pero con tipo explícito (query_as).
///
/// ```ignore
/// let users = q_as!(User, "SELECT * FROM users", [])?;
/// ```
#[macro_export]
macro_rules! q_as {
    ($type:ty, $sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query_as::<_, $type>($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_all(&*$crate::db::POOL)
            .await
            .map_err($crate::error::AppError::from)
    }};
}

/// Ejecutar INSERT/UPDATE/DELETE y devolver filas afectadas.
///
/// ```ignore
/// let affected = x!("INSERT INTO users ...", [name, email])?;
/// ```
#[macro_export]
macro_rules! x {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.execute(&*$crate::db::POOL)
            .await
            .map(|r| r.rows_affected())
            .map_err($crate::error::AppError::from)
    }};
}
