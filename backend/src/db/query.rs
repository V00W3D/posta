// TYPE: Functional
// ROLE: DB directa — db::query("SELECT...", &[&a]) hermoso.
// RESPONSIBILITY: Sin let client, sin Q/V raros.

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

// Compatibilidad vieja db("sql").con(&v).uno() — no usar, pero compila
pub fn db(sql: &str) -> Q { Q { sql: sql.to_string(), params: Vec::new() } }
pub struct Q { sql: String, params: Vec<Box<dyn ToSql + Send + Sync>> }
impl Q {
    pub fn con<T>(mut self, v: T) -> Self where T: ToSql + Send + Sync + 'static { self.params.push(Box::new(v)); self }
    pub async fn uno<T>(self) -> Result<T, AppError> where T: for<'a> FromRow<'a> { let c = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?; let r = c.query_opt(&self.sql, &self.params.iter().map(|p| p.as_ref() as &(dyn ToSql + Sync)).collect::<Vec<_>>()).await.map_err(|e| AppError::Internal(e.to_string()))?.ok_or(AppError::NotFound)?; T::from_row(&r).map_err(|e| AppError::Internal(e.to_string())) }
    pub async fn muchos<T>(self) -> Result<Vec<T>, AppError> where T: for<'a> FromRow<'a> { let c = pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?; let rows = c.query(&self.sql, &self.params.iter().map(|p| p.as_ref() as &(dyn ToSql + Sync)).collect::<Vec<_>>()).await.map_err(|e| AppError::Internal(e.to_string()))?; Ok(rows.iter().map(|r| T::from_row(r)).collect::<Result<Vec<_>, _>>().map_err(|e| AppError::Internal(e.to_string()))?) }
}
pub trait FromRow<'a>: Sized { fn from_row(row: &'a tokio_postgres::Row) -> Result<Self, tokio_postgres::Error>; }
impl<'a> FromRow<'a> for i32 { fn from_row(row: &'a tokio_postgres::Row) -> Result<Self, tokio_postgres::Error> { row.try_get(0) } }
