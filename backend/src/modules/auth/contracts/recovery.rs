//! Contrato de recovery: pedido público por email y reseteo con token.
//! El token viaja al email registrado (canal de mentira al log); el reseteo
//! exige la misma clave fuerte del registro.

use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

use crate::modules::auth::contracts::register::clave_fuerte;

fn email_chico<'de, D>(d: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    String::deserialize(d).map(|s| s.trim().to_lowercase())
}

fn recorta<'de, D>(d: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    String::deserialize(d).map(|s| s.trim().to_string())
}

/// Pide un token de recovery para el email dado. Siempre responde 200,
/// exista o no la cuenta (sin oráculo).
#[derive(Deserialize, Serialize, Debug, Validate, ToSchema)]
#[schema(as = RecoveryRequestInput)]
pub struct RequestInput {
    /// Email de la cuenta; se compara en minúsculas.
    #[serde(deserialize_with = "email_chico")]
    #[validate(email(message = "dirección inválida"))]
    pub email: String,
}

/// Salida del pedido: en cuánto vence el token.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = RecoveryRequestOutput)]
pub struct RequestOutput {
    /// Segundos hasta que el token vence (60 minutos = 3600).
    pub expires_in_secs: i64,
}

/// Resetea la clave con el token recibido por email.
#[derive(Deserialize, Serialize, Debug, Validate, ToSchema)]
#[schema(as = RecoveryResetInput)]
pub struct ResetInput {
    /// Token de recovery tal como llegó por email (se compara por hash).
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 1, max = 128, message = "el token no puede estar vacío"))]
    pub token: String,
    /// Clave nueva; misma política fuerte del registro, se guarda con hash.
    #[serde(skip_serializing)]
    #[validate(custom(function = "clave_fuerte"))]
    pub new_password: String,
}

/// Clave actualizada: marca de éxito sin datos sensibles.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = RecoveryResetOutput)]
pub struct ResetOutput {
    /// Siempre `true` si no falló: la clave quedó actualizada.
    pub reset: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normaliza_email_y_exige_clave_fuerte() {
        let input: RequestInput =
            serde_json::from_str(r#"{"email":"  Juan@Ejemplo.COM  "}"#).unwrap();
        assert!(input.validate().is_ok());
        assert_eq!(input.email, "juan@ejemplo.com");
        let debil: ResetInput = serde_json::from_str(
            r#"{"token":"abc","new_password":"corta"}"#,
        )
        .unwrap();
        assert!(debil.validate().is_err());
        let fuerte: ResetInput = serde_json::from_str(
            r#"{"token":"abc","new_password":"Clave1234!"}"#,
        )
        .unwrap();
        assert!(fuerte.validate().is_ok());
    }
}
