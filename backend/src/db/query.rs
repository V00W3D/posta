// TYPE: Functional
// ROLE: Queries sobre el pool — builder mínimo sin macros.
// RESPONSIBILITY: Db::sql() para filas, Db::col() para una columna,
//                  con binds encadenados. Siempre contra POOL.
// MAIN OPERATION: Db::sql(), Db::col() + remates many/one/exec/maybe.

use sqlx::{
    Decode, Encode, FromRow, Type,
    postgres::{PgArguments, PgRow, Postgres},
    query::{Query, QueryScalar},
};

use super::pool;
use crate::error::AppError;

/// Punto de entrada. Siempre arranca con el SQL fijo (literal &'static):
/// `Db::col("SELECT ...").bind(a).one().await?`
///
/// Los binds aceptan cualquier lifetime (se codifican al bindear); solo el
/// SQL debe ser literal. Para SQL dinámico queda QueryBuilder (list_postas).
pub struct Db;

impl Db {
    /// Query de filas (SELECT) o escritura (INSERT/UPDATE/DELETE).
    pub fn sql<'q>(sql: &'static str) -> Q<'q> {
        Q { inner: sqlx::query(sql) }
    }

    /// Query de una sola columna (id, count, ...).
    pub fn col<'q, O>(sql: &'static str) -> V<'q, O>
    where
        O: for<'r> Decode<'r, Postgres> + Type<Postgres>,
    {
        V {
            inner: sqlx::query_scalar(sql),
        }
    }
}

/// Query con binds encadenados sobre el pool. Remata en many/one/exec.
pub struct Q<'q> {
    inner: Query<'q, Postgres, PgArguments>,
}

impl<'q> Q<'q> {
    pub fn bind<'t, T>(mut self, value: T) -> Self
    where
        T: Encode<'t, Postgres> + Type<Postgres>,
    {
        self.inner = self.inner.bind(value);
        self
    }

    /// Muchas filas tipadas (FromRow).
    pub async fn many<O>(self) -> Result<Vec<O>, AppError>
    where
        O: for<'r> FromRow<'r, PgRow>,
    {
        let rows = self.inner.fetch_all(pool()).await?;
        Ok(rows
            .iter()
            .map(O::from_row)
            .collect::<Result<Vec<O>, sqlx::Error>>()?)
    }

    /// Una fila tipada o 404.
    pub async fn one<O>(self) -> Result<O, AppError>
    where
        O: for<'r> FromRow<'r, PgRow>,
    {
        let row = self
            .inner
            .fetch_optional(pool())
            .await?
            .ok_or(AppError::NotFound)?;
        Ok(O::from_row(&row)?)
    }

    /// Escritura. Devuelve filas afectadas.
    pub async fn exec(self) -> Result<u64, AppError> {
        Ok(self.inner.execute(pool()).await?.rows_affected())
    }
}

/// Query de una columna con binds encadenados. Remata en one/maybe.
pub struct V<'q, O> {
    inner: QueryScalar<'q, Postgres, O, PgArguments>,
}

impl<'q, O> V<'q, O> {
    pub fn bind<T>(mut self, value: T) -> Self
    where
        T: 'q + Encode<'q, Postgres> + Type<Postgres>,
    {
        self.inner = self.inner.bind(value);
        self
    }

    /// Valor o 404.
    pub async fn one(self) -> Result<O, AppError>
    where
        O: for<'r> Decode<'r, Postgres> + Type<Postgres> + Send + Unpin,
    {
        self.inner
            .fetch_optional(pool())
            .await?
            .ok_or(AppError::NotFound)
    }

    /// Valor opcional.
    pub async fn maybe(self) -> Result<Option<O>, AppError>
    where
        O: for<'r> Decode<'r, Postgres> + Type<Postgres> + Send + Unpin,
    {
        Ok(self.inner.fetch_optional(pool()).await?)
    }
}
