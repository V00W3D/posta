// TYPE: Functional
// ROLE: Validación de inputs — una sola puerta.
// RESPONSIBILITY: Ocultar la ceremonia de validator detrás de `validate(&x)?`.
// MAIN OPERATION: validate().

use crate::error::AppError;

/// Validar un input. Si falla, devuelve AppError::Validation con el mensaje.
///
/// ```ignore
/// validate(&input)?; // validó? sigue. no validó? devuelve error.
/// ```
pub fn validate<T: validator::Validate>(input: &T) -> Result<(), AppError> {
    input.validate().map_err(|e| AppError::Validation(e.to_string()))
}
