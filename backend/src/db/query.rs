// TYPE: Functional
// ROLE: DB directa — db::query("SELECT...", &[&a]) hermoso.
// RESPONSIBILITY: Sin let client, sin Q/V.

use tokio_postgres::types::ToSql;

use crate::db::pool;
use crate::error::AppError;

pub async fn query(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Vec<tokio_postgres::Row>, AppError> {
    let client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    client.query(sql, params).await.map_err(|e| AppError::Internal(e.to_string()))
}
pub async fn query_one(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<tokio_postgres::Row, AppError> {
    let client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    client.query_one(sql, params).await.map_err(|e| AppError::Internal(e.to_string()))
}
pub async fn query_opt(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Option<tokio_postgres::Row>, AppError> {
    let client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    client.query_opt(sql, params).await.map_err(|e| AppError::Internal(e.to_string()))
}
pub async fn execute(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, AppError> {
    let client = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    client.execute(sql, params).await.map_err(|e| AppError::Internal(e.to_string()))
}
