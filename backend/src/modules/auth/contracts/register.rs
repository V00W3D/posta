//! Contrato de registro: entrada que crea la cuenta y salida con la sesión inicial.
//! Normaliza al deserializar (recorta, minúsculas el email, limpia listas) y
//! valida con el derive; el service recibe todo masticado.

use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use validator::Validate;

fn recorta<'de, D>(d: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    String::deserialize(d).map(|s| s.trim().to_string())
}

fn email_chico<'de, D>(d: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    String::deserialize(d).map(|s| s.trim().to_lowercase())
}

fn lista_limpia<'de, D>(d: D) -> Result<Vec<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Vec::<String>::deserialize(d).map(|v| {
        v.into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect()
    })
}

/// Datos para crear una cuenta. Todo es obligatorio salvo `middle_names`.
#[derive(Deserialize, Serialize, Debug, Validate, ToSchema)]
#[schema(as = RegisterInput)]
pub struct Input {
    /// Nombre de usuario único, de 3 a 30 caracteres.
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 3, max = 30, message = "el usuario mide 3 a 30 caracteres"))]
    pub username: String,
    /// Correo único; se guarda en minúsculas.
    #[serde(deserialize_with = "email_chico")]
    #[validate(email(message = "dirección inválida"))]
    pub email: String,
    /// Clave de 8 caracteres como mínimo; se guarda con hash, nunca en claro.
    #[serde(skip_serializing)]
    #[validate(length(min = 8, message = "la clave mide 8 como mínimo"))]
    pub password: String,
    /// Nombre de pila, de 1 a 100 caracteres.
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 1, max = 100, message = "el nombre mide 1 a 100 caracteres"))]
    pub first_name: String,
    /// Segundos nombres en orden. Puede venir vacío.
    #[serde(default, deserialize_with = "lista_limpia")]
    #[validate(length(max = 10, message = "como mucho 10 segundos nombres"))]
    pub middle_names: Vec<String>,
    /// Apellidos en orden, al menos uno.
    #[serde(deserialize_with = "lista_limpia")]
    #[validate(length(min = 1, max = 10, message = "de 1 a 10 apellidos"))]
    pub last_names: Vec<String>,
}

/// Cuenta creada y sesión inicial emitida (30 días).
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = RegisterOutput)]
pub struct Output {
    /// Token portador de la sesión. Se exhibe una sola vez: en la base solo persiste su hash.
    pub token: String,
    /// Id del usuario creado, en formato uuid.
    #[schema(value_type = String)]
    pub user_id: uuid::Uuid,
}

#[cfg(test)]
mod tests {
    use super::*;

    // El 400 tiene que decir lo mismo que con los value objects.
    #[test]
    fn rechaza_con_mensajes_historicos() {
        let casos = [
            (
                r#"{"username":"ab","email":"j@example.com","password":"clave1234","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#,
                "username: el usuario mide 3 a 30 caracteres",
            ),
            (
                r#"{"username":"juan","email":"mal","password":"clave1234","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#,
                "email: dirección inválida",
            ),
            (
                r#"{"username":"juan","email":"j@example.com","password":"corta","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#,
                "password: la clave mide 8 como mínimo",
            ),
            (
                r#"{"username":"juan","email":"j@example.com","password":"clave1234","first_name":"","middle_names":[],"last_names":["Perez"]}"#,
                "first_name: el nombre mide 1 a 100 caracteres",
            ),
            (
                r#"{"username":"juan","email":"j@example.com","password":"clave1234","first_name":"Juan","middle_names":[],"last_names":[]}"#,
                "last_names: de 1 a 10 apellidos",
            ),
        ];
        for (cuerpo, esperado) in casos {
            let input: Input = serde_json::from_str(cuerpo).unwrap();
            let e = input.validate().unwrap_err().to_string();
            assert_eq!(e, esperado, "cuerpo: {cuerpo}");
        }
        let input: Input = serde_json::from_str(
            r#"{"username":"  juan  ","email":"  Juan@Ejemplo.COM  ","password":"clave1234","first_name":"  Juan  ","middle_names":["  ","Sol"],"last_names":[" Perez "]}"#,
        )
        .unwrap();
        assert!(input.validate().is_ok());
        assert_eq!(input.username, "juan");
        assert_eq!(input.email, "juan@ejemplo.com");
        assert_eq!(input.middle_names, vec!["Sol".to_string()]);
    }

    // Sin middle_names igual parsea (default vacío).
    #[test]
    fn middle_names_opcional() {
        let input: Input = serde_json::from_str(
            r#"{"username":"juan_perez","email":"j@example.com","password":"clave1234","first_name":"Juan","last_names":["Perez"]}"#,
        )
        .unwrap();
        assert!(input.validate().is_ok());
        assert!(input.middle_names.is_empty());
    }
}
