// TYPE: Functional
// ROLE: Capa de acceso a datos — macros de queries SQL.
// RESPONSIBILITY: Exponer macros q!(), x!(), etc. para SQL conciso.
// DEFINES: q!(), x!(), q1!(), q_as!(), q1_as!(), scalar!(), opt!(), tx!(), tx_scalar!().

pub use crate::config::pgsql::Postgres;

/// Ejecutar SELECT y devolver `Vec<PgRow>`.
///
/// ```ignore
/// let rows = q!("SELECT id, username FROM users WHERE email = $1", [email])?;
/// ```
#[macro_export]
macro_rules! q {
    ($sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_all(&*$crate::config::pgsql::POOL)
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
        __q.execute(&*$crate::config::pgsql::POOL)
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
        __q.fetch_optional(&*$crate::config::pgsql::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)?
            .ok_or($crate::utils::error::AppError::NotFound)
    }};
}

/// Ejecutar SELECT mapeado a tipo tipado con FromRow (Vec<T>).
#[macro_export]
macro_rules! q_as {
    ($type:ty, $sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query_as::<$crate::config::pgsql::Postgres, $type>($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_all(&*$crate::config::pgsql::POOL)
            .await
            .map_err($crate::utils::error::AppError::from)
    }};
}

/// Ejecutar SELECT mapeado a tipo tipado con FromRow de 1 fila (T o AppError::NotFound).
#[macro_export]
macro_rules! q1_as {
    ($type:ty, $sql:expr, [$($arg:expr),* $(,)?]) => {{
        let mut __q = sqlx::query_as::<$crate::config::pgsql::Postgres, $type>($sql);
        $(__q = __q.bind($arg);)*
        __q.fetch_optional(&*$crate::config::pgsql::POOL)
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
        __q.fetch_optional(&*$crate::config::pgsql::POOL)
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
        __q.fetch_optional(&*$crate::config::pgsql::POOL)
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
