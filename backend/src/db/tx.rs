// TYPE: Functional
// ROLE: Transacción — placeholder para spike.
// RESPONSIBILITY: Se migra a tokio-postgres nativo caso por caso.

use crate::error::AppError;

pub struct Tx;

impl Tx {
    pub async fn begin() -> Result<Self, AppError> {
        Err(AppError::Internal("Tx no implementado en spike".into()))
    }
    pub async fn commit(self) -> Result<(), AppError> {
        Ok(())
    }
}
