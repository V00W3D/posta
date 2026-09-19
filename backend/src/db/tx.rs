// TYPE: Functional
// ROLE: Transacciones — begin/commit con queries adentro.
// RESPONSIBILITY: Tx::begin() + queries + commit(). Si sale Err (o se
//                  dropea sin commit) la base hace rollback.
//                  Un solo uso: register.
// MAIN OPERATION: Tx::begin(), Tx::commit(), Tx::sql(), Tx::col().

use sqlx::{
    Decode, Encode, Type,
    postgres::{PgArguments, Postgres},
    query::{Query, QueryScalar},
};

use super::pool;
use crate::error::AppError;

/// Transacción en curso.
pub struct Tx {
    tx: sqlx::Transaction<'static, Postgres>,
}

impl Tx {
    pub async fn begin() -> Result<Self, AppError> {
        Ok(Self {
            tx: pool().begin().await?,
        })
    }

    pub async fn commit(self) -> Result<(), AppError> {
        Ok(self.tx.commit().await?)
    }

    pub fn sql(&mut self, sql: &'static str) -> TQ<'_, '_> {
        TQ {
            query: sqlx::query(sql),
            tx: &mut self.tx,
        }
    }

    pub fn col<O>(&mut self, sql: &'static str) -> TQV<'_, '_, O>
    where
        O: for<'r> Decode<'r, Postgres> + Type<Postgres>,
    {
        TQV {
            query: sqlx::query_scalar(sql),
            tx: &mut self.tx,
        }
    }
}

/// Query con binds dentro de una transacción. Remata en exec.
pub struct TQ<'a, 'q> {
    query: Query<'q, Postgres, PgArguments>,
    tx: &'a mut sqlx::Transaction<'static, Postgres>,
}

impl<'a, 'q> TQ<'a, 'q> {
    pub fn bind<'t, T>(mut self, value: T) -> Self
    where
        T: Encode<'t, Postgres> + Type<Postgres>,
    {
        self.query = self.query.bind(value);
        self
    }

    pub async fn exec(self) -> Result<u64, AppError> {
        Ok(self.query.execute(&mut **self.tx).await?.rows_affected())
    }
}

/// Query de una columna dentro de una transacción. Remata en one.
pub struct TQV<'a, 'q, O> {
    query: QueryScalar<'q, Postgres, O, PgArguments>,
    tx: &'a mut sqlx::Transaction<'static, Postgres>,
}

impl<'a, 'q, O> TQV<'a, 'q, O> {
    pub fn bind<T>(mut self, value: T) -> Self
    where
        T: 'q + Encode<'q, Postgres> + Type<Postgres>,
    {
        self.query = self.query.bind(value);
        self
    }

    pub async fn one(self) -> Result<O, AppError>
    where
        O: for<'r> Decode<'r, Postgres> + Type<Postgres> + Send + Unpin,
    {
        Ok(self.query.fetch_one(&mut **self.tx).await?)
    }
}
