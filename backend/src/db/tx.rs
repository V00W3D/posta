// TYPE: Functional
// ROLE: Transacción — placeholder
use crate::error::AppError;
pub struct Tx;
impl Tx {
    pub async fn begin() -> Result<Self, AppError> { Err(AppError::Internal("Tx no usado, usar db::pool().get().await?.transaction().await?".into())) }
}
