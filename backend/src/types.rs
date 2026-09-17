// TYPE: Contract
// ROLE: Tipo global de respuesta — un solo type para todos los handlers.
// RESPONSIBILITY: Establecer que todo handler devuelve Response<T>.
// DEFINES: Response<T> = Result<T, AppError>.

use crate::error::AppError;

/// Tipo de respuesta universal. Todos los handlers devuelven esto.
///
/// ```ignore
/// async fn handler() -> Response<Json<Output>> {
///     let data = q!("SELECT ...", [arg])?;
///     Ok(Json(data))
/// }
/// ```
pub type Response<T> = Result<T, AppError>;
