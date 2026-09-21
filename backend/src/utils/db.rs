// TYPE: Functional
// ROLE: Helpers DB vagos — sin let client, sin Q/V, sin repetir pool.get().
// RESPONSIBILITY: one/opt/exec, with_tx, lookup_id, insert_user_names, split_names, env_parse.
// MAIN OPERATION: query helpers + with_tx() + insert_user_names().

use tokio_postgres::types::ToSql;
use uuid::Uuid;

use crate::db::{pool, sql};
use crate::error::AppError;

// --- Helpers directos sin ceremonia ---
pub async fn one<T>(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<T, AppError>
where
    T: for<'a> FromSqlRow<'a>,
{
    let client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    let row = client.query_one(sql, params).await.map_err(AppError::from)?;
    T::from_row(&row).map_err(|e| AppError::Internal(e.to_string()))
}

pub async fn opt<T>(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Option<T>, AppError>
where
    T: for<'a> FromSqlRow<'a>,
{
    let client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    let row = client.query_opt(sql, params).await.map_err(AppError::from)?;
    match row {
        Some(r) => Ok(Some(T::from_row(&r).map_err(|e| AppError::Internal(e.to_string()))?)),
        None => Ok(None),
    }
}

pub async fn exec(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, AppError> {
    let client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    client.execute(sql, params).await.map_err(AppError::from)
}

// --- Transacción vaga: with_tx(|tx| async move { ... }) ---
pub async fn with_tx<F, T, Fut>(f: F) -> Result<T, AppError>
where
    F: FnOnce(deadpool_postgres::Transaction) -> Fut + Send,
    Fut: std::future::Future<Output = Result<T, AppError>> + Send,
    T: Send,
{
    let mut client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    let tx = client.transaction().await.map_err(|e| AppError::Internal(e.to_string()))?;
    let res = f(tx).await?;
    // El commit se hace dentro de f si es necesario, o acá si f devuelve tx
    // Para simplificar, f debe hacer tx.commit() antes de retornar
    Ok(res)
}

// --- Lookup atómico con mensaje humano ---
pub async fn lookup_id(table: &str, col: &str, val: &str) -> Result<Uuid, AppError> {
    let sql = format!("SELECT id FROM {} WHERE {} = $1", table, col);
    let row = crate::db::query_one(&sql, &[&val as &(dyn tokio_postgres::types::ToSql + Sync)]).await.map_err(|_| AppError::Validation(format!("{} inválido", col)))?;
    Ok(row.get(0))
}

// --- Nombres: split + insert en una sola sentencia UNNEST ---
pub fn split_names<'a>(first: &'a str, middle: &[&'a str], last: &[&'a str]) -> (Vec<&'a str>, Vec<&'a str>, Vec<i16>) {
    let mut kinds = vec!["first"];
    let mut names = vec![first];
    let mut positions = vec![1];
    for (i, n) in middle.iter().enumerate() {
        kinds.push("additional");
        names.push(n);
        positions.push(i as i16 + 1);
    }
    for (i, n) in last.iter().enumerate() {
        kinds.push("last");
        names.push(n);
        positions.push(i as i16 + 1);
    }
    (kinds, names, positions)
}

pub async fn insert_user_names(
    tx: &deadpool_postgres::Transaction<'_>,
    user_id: Uuid,
    first: &str,
    middle: &[&str],
    last: &[&str],
) -> Result<(), AppError> {
    let (kinds, names, positions) = split_names(first, middle, last);
    tx.execute(sql::INSERT_USER_NAMES, &[&user_id as &(dyn tokio_postgres::types::ToSql + Sync), &kinds as &(dyn tokio_postgres::types::ToSql + Sync), &names as &(dyn tokio_postgres::types::ToSql + Sync), &positions as &(dyn tokio_postgres::types::ToSql + Sync)])
        .await
        .map_err(AppError::from)?;
    Ok(())
}

// --- Env parse unificado ---
pub fn env_parse<T: std::str::FromStr>(key: &str, default: T) -> T {
    std::env::var(key).ok().and_then(|v| v.parse().ok()).unwrap_or(default)
}

pub trait FromSqlRow<'a>: Sized {
    fn from_row(row: &'a tokio_postgres::Row) -> Result<Self, tokio_postgres::Error>;
}
impl<'a> FromSqlRow<'a> for Uuid {
    fn from_row(row: &'a tokio_postgres::Row) -> Result<Self, tokio_postgres::Error> {
        row.try_get(0)
    }
}
impl<'a> FromSqlRow<'a> for String {
    fn from_row(row: &'a tokio_postgres::Row) -> Result<Self, tokio_postgres::Error> {
        row.try_get(0)
    }
}
