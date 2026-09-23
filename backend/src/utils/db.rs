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
    req(query_opt(sql, params).await?, || crate::utils::error::AppError::NotFound)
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
pub async fn one(c: &deadpool_postgres::Client, sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<tokio_postgres::Row, crate::utils::error::AppError> {
    req(c.query_opt(sql, params).await?, || crate::utils::error::AppError::NotFound)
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
/// Corre `f` en transacción sobre UNA conexión: BEGIN, COMMIT o ROLLBACK
/// automático; si el ROLLBACK falla se loguea, no se traga en silencio.
pub async fn tx<T>(
    f: impl for<'c> FnOnce(
        &'c deadpool_postgres::Client,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<T, crate::utils::error::AppError>> + 'c>>,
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
