// TYPE: Functional
// ROLE: Helper de validación — un solo lugar para validar inputs.
// RESPONSIBILITY: Ocultar la ceremonia de validator detrás de una función simple.
// MAIN OPERATION: validar() — valida un tipo que impl Validate.

use crate::utils::error::AppError;

/// Validar un input. Si falla, devuelve AppError::Validation con el mensaje.
///
/// ```ignore
/// validar(&input)?; // validó? sigue. no validó? devuelve error.
/// ```
pub fn validar<T: validator::Validate>(input: &T) -> Result<(), AppError> {
    input.validate().map_err(|e| AppError::Validation(e.to_string()))
}
