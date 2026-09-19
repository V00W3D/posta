// TYPE: Functional
// ROLE: Validación de inputs — una sola puerta, sin filtrar valores.
// RESPONSIBILITY: Convertir ValidationErrors en mensaje sin el valor
//                  rechazado (to_string() lo incluye: un password corto
//                  llegaría al cliente y al log). Solo códigos y números.
// MAIN OPERATION: validate().

use crate::error::AppError;

/// Número de los params (min/max) o None si no es número.
fn num(params: &std::collections::HashMap<std::borrow::Cow<'static, str>, serde_json::Value>, key: &str) -> Option<u64> {
    params.get(key)?.as_u64()
}

/// Mensaje por código de validator, sin el valor. Los números (min/max)
/// son seguros de mostrar; los strings del usuario, nunca.
fn field_message(field: &str, code: &str, params: &std::collections::HashMap<std::borrow::Cow<'static, str>, serde_json::Value>) -> String {
    match code {
        "length" | "range" => match (num(params, "min"), num(params, "max")) {
            (Some(min), Some(max)) => format!("{field} debe estar entre {min} y {max}"),
            (Some(min), None) => format!("{field} debe tener al menos {min}"),
            (None, Some(max)) => format!("{field} no puede superar {max}"),
            (None, None) => format!("{field} tiene longitud inválida"),
        },
        "email" => format!("{field} debe ser un email válido"),
        _ => format!("{field} es inválido"),
    }
}

/// Validar un input. Si falla, AppError::Validation sin valores del cliente.
///
/// ```ignore
/// validate(&input)?; // validó? sigue. no validó? devuelve error.
/// ```
pub fn validate<T: validator::Validate>(input: &T) -> Result<(), AppError> {
    match input.validate() {
        Ok(()) => Ok(()),
        Err(errors) => {
            let all = errors.field_errors();
            let mut fields: Vec<(&str, String)> = all
                .iter()
                .filter_map(|(field, errs)| {
                    let field: &str = field;
                    errs.first()
                        .map(|e| (field, field_message(field, &e.code, &e.params)))
                })
                .collect();
            fields.sort_by_key(|(field, _)| *field);
            let message = fields
                .into_iter()
                .map(|(_, msg)| msg)
                .collect::<Vec<_>>()
                .join("; ");
            Err(AppError::Validation(message))
        }
    }
}
