//! Contrato de registro: entrada que crea la cuenta y salida con su id.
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

/// Clave fuerte: 8+ caracteres con mayúscula, minúscula, dígito y especial.
/// Compartida con recovery (misma política, una sola definición).
pub(crate) fn clave_fuerte(clave: &str) -> Result<(), validator::ValidationError> {
    let bien = clave.len() >= 8
        && clave.chars().any(|c| c.is_uppercase())
        && clave.chars().any(|c| c.is_lowercase())
        && clave.chars().any(|c| c.is_ascii_digit())
        && clave.chars().any(|c| !c.is_alphanumeric());
    if bien {
        Ok(())
    } else {
        let mut e = validator::ValidationError::new("clave_debil");
        e.message =
            Some("la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial".into());
        Err(e)
    }
}

fn opt_recortado<'de, D>(d: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Option::<String>::deserialize(d)
        .map(|o| o.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()))
}

/// Teléfono opcional: dígitos, +, espacios, guiones y paréntesis, 7 a 20 caracteres.
fn telefono_opt(t: &str) -> Result<(), validator::ValidationError> {
    let bien = t.len() >= 7
        && t.len() <= 20
        && t.chars().all(|c| c.is_ascii_digit() || "+- ()".contains(c));
    if !bien {
        let mut e = validator::ValidationError::new("telefono_invalido");
        e.message = Some(
            "el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis"
                .into(),
        );
        return Err(e);
    }
    Ok(())
}

fn sexo_chico<'de, D>(d: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Option::<String>::deserialize(d).map(|o| o.map(|s| s.trim().to_lowercase()))
}

/// Sexo opcional: se normaliza a minúsculas; el service usa "otro" si falta.
fn sexo_opt(s: &str) -> Result<(), validator::ValidationError> {
    if !["masculino", "femenino", "otro"].contains(&s) {
        let mut e = validator::ValidationError::new("sexo_invalido");
        e.message = Some("el sexo vale masculino, femenino u otro".into());
        return Err(e);
    }
    Ok(())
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
    /// Clave fuerte; se guarda con hash, nunca en claro.
    #[serde(skip_serializing)]
    #[validate(custom(function = "clave_fuerte"))]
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
    /// Teléfono opcional; se guarda tal cual (puede ser NULL).
    #[serde(default, deserialize_with = "opt_recortado")]
    #[validate(custom(function = "telefono_opt"))]
    pub phone: Option<String>,
    /// Sexo opcional en minúsculas; si falta el service usa "otro".
    #[serde(default, deserialize_with = "sexo_chico")]
    #[validate(custom(function = "sexo_opt"))]
    pub sex: Option<String>,
}

/// Cuenta creada. No emite sesión: el cliente hace `POST /login` después
/// para obtener el token portador.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = RegisterOutput)]
pub struct Output {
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
                r#"{"username":"ab","email":"j@example.com","password":"Clave1234!","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#,
                "username: el usuario mide 3 a 30 caracteres",
            ),
            (
                r#"{"username":"juan","email":"mal","password":"Clave1234!","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#,
                "email: dirección inválida",
            ),
            (
                r#"{"username":"juan","email":"j@example.com","password":"corta","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#,
                "password: la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial",
            ),
            (
                r#"{"username":"juan","email":"j@example.com","password":"minusculas1","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#,
                "password: la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial",
            ),
            (
                r#"{"username":"juan","email":"j@example.com","password":"Clave1234!","first_name":"","middle_names":[],"last_names":["Perez"]}"#,
                "first_name: el nombre mide 1 a 100 caracteres",
            ),
            (
                r#"{"username":"juan","email":"j@example.com","password":"Clave1234!","first_name":"Juan","middle_names":[],"last_names":[]}"#,
                "last_names: de 1 a 10 apellidos",
            ),
        ];
        for (cuerpo, esperado) in casos {
            let input: Input = serde_json::from_str(cuerpo).unwrap();
            let e = input.validate().unwrap_err().to_string();
            assert_eq!(e, esperado, "cuerpo: {cuerpo}");
        }
        let input: Input = serde_json::from_str(
            r#"{"username":"  juan  ","email":"  Juan@Ejemplo.COM  ","password":"Clave1234!","first_name":"  Juan  ","middle_names":["  ","Sol"],"last_names":[" Perez "]}"#,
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
            r#"{"username":"juan_perez","email":"j@example.com","password":"Clave1234!","first_name":"Juan","last_names":["Perez"]}"#,
        )
        .unwrap();
        assert!(input.validate().is_ok());
        assert!(input.middle_names.is_empty());
    }

    // Teléfono y sexo opcionales: validan formato y lista blanca, sexo normaliza.
    #[test]
    fn phone_y_sex_opcionales() {
        let input: Input = serde_json::from_str(
            r#"{"username":"juan_perez","email":"j@example.com","password":"Clave1234!","first_name":"Juan","last_names":["Perez"],"phone":"+54 381 123-4567","sex":" Masculino "}"#,
        )
        .unwrap();
        assert!(input.validate().is_ok());
        assert_eq!(input.phone.as_deref(), Some("+54 381 123-4567"));
        assert_eq!(input.sex.as_deref(), Some("masculino"));
        let input: Input = serde_json::from_str(
            r#"{"username":"juan_perez","email":"j@example.com","password":"Clave1234!","first_name":"Juan","last_names":["Perez"],"phone":"abc","sex":"invalido"}"#,
        )
        .unwrap();
        let e = input.validate().unwrap_err().to_string();
        assert!(e.contains("phone: el teléfono pide"), "error: {e}");
        assert!(e.contains("sex: el sexo vale"), "error: {e}");
    }
}
