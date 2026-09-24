// Acceso a la base: pool global con consultas sueltas y transacciones sobre
// una sola conexión (BEGIN/COMMIT solo valen ahí). Los errores viajan por el
// `From` único de `AppError`; 0 filas es `NotFound` vía `query_opt` + `req`.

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
    let c = cliente().await?;
    one_en(&c, sql, params).await
}
/// Ejecuta una consulta que devuelve cero o una fila.
pub async fn query_opt(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<Option<tokio_postgres::Row>, crate::utils::error::AppError> {
    Ok(cliente().await?.query_opt(sql, params).await?)
}
/// Convierte un `Option` en error de API; evita los `ok_or` sueltos en cada service.
pub fn req<T>(opt: Option<T>, err: impl FnOnce() -> crate::utils::error::AppError) -> Result<T, crate::utils::error::AppError> {
    opt.ok_or_else(err)
}
/// Consulta sobre UNA conexión ya pedida que devuelve exactamente una fila (0 filas → NotFound).
pub async fn one_en(c: &deadpool_postgres::Client, sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<tokio_postgres::Row, crate::utils::error::AppError> {
    req(c.query_opt(sql, params).await?, || crate::utils::error::AppError::NotFound)
}
/// Ejecuta una escritura y devuelve filas afectadas.
pub async fn execute(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, crate::utils::error::AppError> {
    Ok(cliente().await?.execute(sql, params).await?)
}
/// Trabajo de una transacción sobre la conexión única: el futuro en caja que
/// devuelve el service adentro de `tx`.
pub type TxWork<'c, T> = std::pin::Pin<Box<dyn std::future::Future<Output = Result<T, crate::utils::error::AppError>> + 'c>>;
/// Corre `f` en transacción sobre UNA conexión: BEGIN, COMMIT o ROLLBACK
/// automático; si el ROLLBACK falla se loguea, no se traga en silencio.
pub async fn tx<T>(
    f: impl for<'c> FnOnce(&'c deadpool_postgres::Client) -> TxWork<'c, T>,
) -> Result<T, crate::utils::error::AppError> {
    let c = cliente().await?;
    c.execute("BEGIN", &[]).await?;
    let out = f(&c).await;
    if out.is_ok() {
        c.execute("COMMIT", &[]).await?;
    } else if let Err(rb) = c.execute("ROLLBACK", &[]).await {
        tracing::error!("rollback falló: {rb}");
    }
    out
}
