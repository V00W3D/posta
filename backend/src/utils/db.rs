// TYPE: Functional
// ROLE: DB directa — db::query("SELECT...", &[&a]) hermoso, una sola manera.
// RESPONSIBILITY: Sin let client, sin Q/V, sin casts. Los errores viajan por `?`
//                  hasta el From único (con chain y sqlstate).

use tokio_postgres::types::ToSql;

use crate::config::pgsql::pool;

pub async fn query(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Vec<tokio_postgres::Row>, crate::utils::error::AppError> {
    let client = pool().get().await?;
    Ok(client.query(sql, params).await?)
}
pub async fn query_one(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<tokio_postgres::Row, crate::utils::error::AppError> {
    let client = pool().get().await?;
    Ok(client.query_one(sql, params).await?)
}
pub async fn query_opt(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Option<tokio_postgres::Row>, crate::utils::error::AppError> {
    let client = pool().get().await?;
    Ok(client.query_opt(sql, params).await?)
}
// Lookup que falla con tu error (reemplaza query_opt + ok_or_else + get en 3 sitios).
pub async fn one_or(sql: &str, params: &[&(dyn ToSql + Sync)], err: crate::utils::error::AppError) -> Result<tokio_postgres::Row, crate::utils::error::AppError> {
    let client = pool().get().await?;
    Ok(client.query_opt(sql, params).await?.ok_or(err)?)
}
pub async fn execute(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, crate::utils::error::AppError> {
    let client = pool().get().await?;
    Ok(client.execute(sql, params).await?)
}
// Una conexión para todo el service (transacción real): BEGIN y COMMIT
// solo valen sobre la misma conexión del pool. Sin esto son decorativos.
pub async fn conn() -> Result<deadpool_postgres::Client, crate::utils::error::AppError> {
    Ok(pool().get().await?)
}
