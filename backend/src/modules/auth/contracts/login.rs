//! Contrato de login: identidad (username o email) más clave, y salida con sesión.

use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

/// Credenciales para abrir una sesión. La identidad acepta username o email.
#[derive(Deserialize, Serialize, Debug, Validate, ToSchema)]
#[schema(as = LoginInput)]
pub struct Input {
    /// Username o email de la cuenta (se recorta; el email se compara en minúsculas).
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 1, max = 320, message = "la identidad no puede estar vacía"))]
    pub identity: String,
    /// Clave de la cuenta; nunca se guarda ni se devuelve en claro.
    #[serde(skip_serializing)]
    #[validate(length(min = 1, message = "la clave no puede estar vacía"))]
    pub password: String,
}

fn recorta<'de, D>(d: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    String::deserialize(d).map(|s| s.trim().to_string())
}

/// Sesión abierta (access 15 min): token portador más su dueño.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = LoginOutput)]
pub struct Output {
    /// Token portador de la sesión. Se exhibe una sola vez: en la base solo persiste su hash.
    pub token: String,
    /// Id del usuario dueño de la sesión, en formato uuid.
    #[schema(value_type = String)]
    pub user_id: uuid::Uuid,
    /// Nombre del usuario (para avatar y saludo en el frontend).
    pub username: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rechaza_identidad_vacia() {
        let input: Input =
            serde_json::from_str(r#"{"identity":"  ","password":"clave1234"}"#).unwrap();
        assert!(input.validate().is_err());
        let input: Input =
            serde_json::from_str(r#"{"identity":"juan","password":"clave1234"}"#).unwrap();
        assert!(input.validate().is_ok());
        assert_eq!(input.identity, "juan");
    }
}
