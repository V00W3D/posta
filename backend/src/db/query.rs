// TYPE: Functional
// ROLE: DB directa — db::query("SELECT...", &[&a]) hermoso.
// RESPONSIBILITY: Sin let client, sin Q/V. Los errores viajan por `?`
//                  hasta el From único de error.rs (con chain y sqlstate).

use tokio_postgres::types::ToSql;

use crate::db::pool;

pub async fn query(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Vec<tokio_postgres::Row>, crate::error::AppError> {
    let client = pool().get().await?;
    Ok(client.query(sql, params).await?)
}
pub async fn query_one(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<tokio_postgres::Row, crate::error::AppError> {
    let client = pool().get().await?;
    Ok(client.query_one(sql, params).await?)
}
pub async fn query_opt(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Option<tokio_postgres::Row>, crate::error::AppError> {
    let client = pool().get().await?;
    Ok(client.query_opt(sql, params).await?)
}
pub async fn execute(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, crate::error::AppError> {
    let client = pool().get().await?;
    Ok(client.execute(sql, params).await?)
}
