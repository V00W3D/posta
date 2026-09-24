//! Contrato de verificación por canal: pide un código y lo confirma.
//! El mismo par de tipos sirve para email y teléfono; el canal lo pone el path.

use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

fn recorta<'de, D>(d: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    String::deserialize(d).map(|s| s.trim().to_string())
}

/// Pide un código de 6 dígitos para el destino dado (email o teléfono nuevo).
#[derive(Deserialize, Serialize, Debug, Validate, ToSchema)]
#[schema(as = VerifyRequestInput)]
pub struct RequestInput {
    /// Destino a verificar: email (se guarda en minúsculas) o teléfono con `+`.
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 3, max = 320, message = "el destino no puede estar vacío"))]
    pub value: String,
}

/// Salida del pedido: en cuánto vence el código.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = VerifyRequestOutput)]
pub struct RequestOutput {
    /// Segundos hasta que el código vence (15 minutos = 900).
    pub expires_in_secs: i64,
}

/// Confirma el código recibido por el canal.
#[derive(Deserialize, Serialize, Debug, Validate, ToSchema)]
#[schema(as = VerifyConfirmInput)]
pub struct ConfirmInput {
    /// Código de 6 dígitos que llegó por el canal.
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 6, max = 6, message = "el código mide 6 dígitos"))]
    pub code: String,
}

/// Destino verificado: qué quedó marcado como válido.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = VerifyConfirmOutput)]
pub struct ConfirmOutput {
    /// Siempre `true` si no falló: el destino quedó verificado.
    pub verified: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rechaza_codigo_corto() {
        let input: RequestInput =
            serde_json::from_str(r#"{"value":"  juan@example.com  "}"#).unwrap();
        assert!(input.validate().is_ok());
        assert_eq!(input.value, "juan@example.com");
        let confirm: ConfirmInput = serde_json::from_str(r#"{"code":"12345"}"#).unwrap();
        assert!(confirm.validate().is_err());
        let confirm: ConfirmInput = serde_json::from_str(r#"{"code":"123456"}"#).unwrap();
        assert!(confirm.validate().is_ok());
    }
}
