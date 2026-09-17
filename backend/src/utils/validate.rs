// TYPE: Functional
// ROLE: Helper de validación — un solo lugar para validar inputs.
// RESPONSIBILITY: Ocultar la ceremonia de validator detrás de una función simple.
// MAIN OPERATION: validate() — valida un tipo que implementa Validate.

use crate::utils::error::AppError;

/// Validar un input. Si falla, devuelve AppError::Validation con el mensaje.
///
/// ```ignore
/// validate(&input)?; // validó? sigue. no validó? devuelve error.
/// ```
pub fn validate<T: validator::Validate>(input: &T) -> Result<(), AppError> {
    input.validate().map_err(|e| AppError::Validation(e.to_string()))
}
