// Acceso a la base: pool global con consultas sueltas y transacciones sobre
// una sola conexión (BEGIN/COMMIT solo valen ahí). Los errores viajan por el
// `From` único de `AppError`; 0 filas es `NotFound` vía `query_opt` + `req`.

use std::marker::PhantomData;

use tokio_postgres::types::ToSql;
use uuid::Uuid;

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

/// Id tipado sobre `Uuid`: el marcador distingue tablas sin duplicar impls.
/// Los servicios reciben estos tipos y ningún id crudo sale del gateway.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Id<T>(pub Uuid, PhantomData<T>);

/// Marca filas de `users`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct User;
/// Marca filas de `devices`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Device;
/// Marca filas de `roles` (catálogo semilla).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Role;
/// Marca filas de `device_types` (catálogo semilla).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct DeviceType;

/// Id de `users`.
pub type UserId = Id<User>;
/// Id de `devices`.
pub type DeviceId = Id<Device>;
/// Id de `roles`.
pub type RoleId = Id<Role>;
/// Id de `device_types`.
pub type DeviceTypeId = Id<DeviceType>;

impl<T> Id<T> {
    /// Expone el `Uuid` interno para bindear parámetros.
    pub fn as_uuid(&self) -> &Uuid {
        &self.0
    }
}

impl<T> From<Uuid> for Id<T> {
    fn from(id: Uuid) -> Self {
        Self(id, PhantomData)
    }
}

impl<T> FromRow for Id<T> {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, crate::utils::error::AppError> {
        let id: Uuid = row
            .try_get("id")
            .map_err(|e| crate::utils::error::AppError::internal(e.to_string()))?;
        Ok(Self(id, PhantomData))
    }
}

/// Mapea una fila de la base a un valor tipado por nombre de columna.
/// Cada impl usa `try_get("columna")`, nunca índices posicionales,
/// así un reorden de columnas no corre los valores en silencio.
/// Falla con `AppError` tipado si la forma de la fila no cuadra.
pub trait FromRow: Sized {
    /// Arma un valor desde la fila dada; falla con error tipado si la forma no cuadra.
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, crate::utils::error::AppError>;
}

/// Corre la consulta sobre una conexión ya pedida y mapea la única
/// fila que sale (cero filas se vuelve `NotFound`).
pub async fn one_en_as<T: FromRow>(
    c: &deadpool_postgres::Client,
    sql: &str,
    params: &[&(dyn ToSql + Sync)],
) -> Result<T, crate::utils::error::AppError> {
    T::from_row(&one_en(c, sql, params).await?)
}

/// Corre la consulta con una conexión del pool y mapea la única fila que sale.
/// Cero filas se vuelve `NotFound`; el resto viaja por el `From` único.
pub async fn query_one_as<T: FromRow>(
    sql: &str,
    params: &[&(dyn ToSql + Sync)],
) -> Result<T, crate::utils::error::AppError> {
    one_en_as(&cliente().await?, sql, params).await
}

/// Corre la consulta con una conexión del pool y mapea cada fila que sale.
/// Devuelve el vector vacío si no hay filas; falla si alguna fila no cuadra.
pub async fn query_many_as<T: FromRow>(
    sql: &str,
    params: &[&(dyn ToSql + Sync)],
) -> Result<Vec<T>, crate::utils::error::AppError> {
    query(sql, params)
        .await?
        .iter()
        .map(T::from_row)
        .collect()
}
/// Ejecuta una escritura y devuelve filas afectadas.
pub async fn execute(sql: &str, params: &[&(dyn ToSql + Sync)]) -> Result<u64, crate::utils::error::AppError> {
    Ok(cliente().await?.execute(sql, params).await?)
}
/// Trabajo en transacción: se pide con closure async directo porque el
/// toolchain (Rust 1.85+, edición 2024) ya soporta `async |c| {...}`.
pub async fn tx<T>(
    f: impl for<'c> AsyncFnOnce(&'c deadpool_postgres::Client) -> Result<T, crate::utils::error::AppError>,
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
/// Lee el id tipado de una fila de catálogo semilla por nombre; la tabla se
/// valida contra lista blanca porque se interpola (no puede ser parámetro).
pub async fn seed_id<T>(
    c: &deadpool_postgres::Client,
    tabla: &str,
    nombre: &str,
) -> Result<Id<T>, crate::utils::error::AppError> {
    let id: Uuid = seed(c, tabla, nombre).await?.get(0);
    Ok(Id(id, PhantomData))
}
/// Inserta una fila con `RETURNING id` sobre una conexión ya pedida y devuelve
/// el id (`Uuid`) generado.
pub async fn insert_id(
    c: &deadpool_postgres::Client,
    sql: &str,
    params: &[&(dyn ToSql + Sync)],
) -> Result<Uuid, crate::utils::error::AppError> {
    Ok(one_en(c, sql, params).await?.get(0))
}
pub async fn seed(
    c: &deadpool_postgres::Client,
    tabla: &str,
    nombre: &str,
) -> Result<tokio_postgres::Row, crate::utils::error::AppError> {
    let que = match tabla {
        "roles" => format!("el rol '{nombre}'"),
        "device_types" => format!("el device_type '{nombre}'"),
        _ => return Err(crate::utils::error::AppError::internal(format!("seed incompleto: tabla desconocida '{tabla}'"))),
    };
    let sql = format!("SELECT id FROM {tabla} WHERE name = $1");
    req(
        c.query_opt(&sql, &[&nombre]).await?,
        || crate::utils::error::AppError::internal(format!("seed incompleto: falta {que}")),
    )
}
