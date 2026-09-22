// TYPE: Functional
// ROLE: DB directa — db::query("SELECT...", &[&a]) hermoso, una sola manera.
// RESPONSIBILITY: Sin checkout, sin Q/V, sin casts. La conexión ya está lista
//                  (config::pgsql la deja preparada); los errores viajan por `?`
//                  hasta el From único (con chain y sqlstate).

use tokio_postgres::types::ToSql;

use crate::config::pgsql::client;

pub async fn query(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Vec<tokio_postgres::Row>, crate::utils::error::AppError> {
    Ok(client().query(sql, params).await?)
}
pub async fn query_one(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<tokio_postgres::Row, crate::utils::error::AppError> {
    Ok(client().query_one(sql, params).await?)
}
pub async fn query_opt(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Option<tokio_postgres::Row>, crate::utils::error::AppError> {
    Ok(client().query_opt(sql, params).await?)
}
pub async fn execute(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, crate::utils::error::AppError> {
    Ok(client().execute(sql, params).await?)
}
