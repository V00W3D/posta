// TYPE: Functional
// ROLE: Capa de acceso a datos — pool global + macros de queries.
// RESPONSIBILITY: Exponer POOL y macros q!(), x!() para SQL sin ceremonia.
// DEFINES: POOL (PgPool global), q!() (SELECT → Vec<PgRow>), x!() (INSERT/UPDATE/DELETE → affected rows).

use sqlx::postgres::{PgPool, PgPoolOptions};
pub use sqlx::Postgres;
use std::sync::LazyLock;
use std::time::Duration;

/// Pool global — se usa como `db::POOL`, nunca se pasa como parámetro.
pub static POOL: LazyLock<PgPool> = LazyLock::new(|| {
    let url = crate::utils::env::required("DATABASE_URL");
    tokio::runtime::Handle::current()
        .block_on(
            PgPoolOptions::new()
                .max_connections(5)
                .acquire_timeout(Duration::from_secs(5))
                .connect(&url),
        )
        .expect("No se pudo conectar a la DB")
});

/// Ejecutar SELECT y devolver `Vec<PgRow>`.
///
/// ```ignore
/// let rows = q!("SELECT id, username FROM users WHERE email = $1", [email])?;
/// let user_id: uuid::Uuid = rows[0].get("id");
/// let username: String = rows[0].get("username");
/// ```
#[macro_export]
macro_rules! q {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_all(&*$crate::utils::db::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)
    }};
}

/// Ejecutar INSERT/UPDATE/DELETE y devolver filas afectadas.
///
/// ```ignore
/// let n = x!("INSERT INTO users ...", [name, email])?;
/// ```
#[macro_export]
macro_rules! x {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.execute(&*$crate::utils::db::POOL)
            .await
            .map(|r| r.rows_affected())
            .map_err($crate::utils::error::AppError::from)
    }};
}

/// Ejecutar SELECT de una fila opcional o requerida (devuelve AppError::NotFound si no existe).
#[macro_export]
macro_rules! q1 {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_optional(&*$crate::utils::db::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)?
            .ok_or($crate::utils::error::AppError::NotFound)
    }};
}

/// Ejecutar SELECT mapeado a tipo tipado con FromRow (Vec<T>).
#[macro_export]
macro_rules! q_as {
    ($type:ty, $sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query_as::<$crate::utils::db::Postgres, $type>($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_all(&*$crate::utils::db::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)
    }};
}

/// Ejecutar SELECT mapeado a tipo tipado con FromRow de 1 fila (T o AppError::NotFound).
#[macro_export]
macro_rules! q1_as {
    ($type:ty, $sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query_as::<$crate::utils::db::Postgres, $type>($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_optional(&*$crate::utils::db::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)?
            .ok_or($crate::utils::error::AppError::NotFound)
    }};
}

/// Ejecutar query que devuelve un único valor escalar (ej: ID, COUNT, etc.) o NotFound.
#[macro_export]
macro_rules! scalar {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query_scalar($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_optional(&*$crate::utils::db::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)?
            .ok_or($crate::utils::error::AppError::NotFound)
    }};
}

/// Ejecutar SELECT de una fila opcional (devuelve Option<PgRow>).
#[macro_export]
macro_rules! opt {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_optional(&*$crate::utils::db::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)
    }};
}

/// Ejecutar INSERT/UPDATE/DELETE sobre una transacción (&mut *tx).
#[macro_export]
macro_rules! tx {
    ($tx:expr, $sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.execute(&mut **$tx)
            .await
            .map(|r| r.rows_affected())
            .map_err($crate::utils::error::AppError::from)
    }};
}

/// Ejecutar query escalar sobre una transacción (&mut *tx).
#[macro_export]
macro_rules! tx_scalar {
    ($tx:expr, $sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query_scalar($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_one(&mut **$tx)
            .await
            .map_err($crate::utils::error::AppError::from)
    }};
}


