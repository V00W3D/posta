//                  From único (con chain y sqlstate). Los SELECTs sueltos usan
//                  el pool directo; el service que escribe pide UNA con conn().

use tokio_postgres::types::ToSql;

use crate::config::pgsql::pool;

// Pide una conexión del pool; único punto de obtención.
async fn cliente() -> Result<deadpool_postgres::Client, crate::utils::error::AppError> {
    Ok(pool().get().await?)
}

/// Ejecuta una consulta que devuelve varias filas, con una conexión del pool.
pub async fn query(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Vec<tokio_postgres::Row>, crate::utils::error::AppError> {
    Ok(cliente().await?.query(sql, params).await?)
}
/// Ejecuta una consulta que devuelve exactamente una fila.
///
/// # Errors
///
/// `AppError::NotFound` si no hay filas; el resto viaja por el `From` único.
pub async fn query_one(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<tokio_postgres::Row, crate::utils::error::AppError> {
    // Va por query_opt para que 0 filas sea NotFound (404) y no 500:
    // el error de fila de tokio-postgres no trae SqlState y caía en Internal.
    query_opt(sql, params)
        .await?
        .ok_or(crate::utils::error::AppError::NotFound)
}
/// Ejecuta una consulta que devuelve cero o una fila.
pub async fn query_opt(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Option<tokio_postgres::Row>, crate::utils::error::AppError> {
    Ok(cliente().await?.query_opt(sql, params).await?)
}
/// Ejecuta una escritura y devuelve filas afectadas.
pub async fn execute(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, crate::utils::error::AppError> {
    Ok(cliente().await?.execute(sql, params).await?)
}
/// Entrega UNA conexión del pool para todo un service.
///
/// Un `BEGIN`/`COMMIT` solo vale sobre la misma conexión: pedirla una vez
/// por service es lo que hace verdadera la transacción. Para consultas
/// sueltas, `query` y compañía ya piden la suya.
pub async fn conn() -> Result<deadpool_postgres::Client, crate::utils::error::AppError> {
    cliente().await
}
