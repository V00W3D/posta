use serde::{Deserialize, Serialize};
use validator::{Validate, ValidateEmail, ValidationError, ValidationErrors};

// Value objects del registro: cada uno normaliza al parsear y valida a mano.
// El service los recibe ya masticados y nunca llama `.trim()` ni cuenta nada.

/// Arma el error de validación con el mensaje que ve el vecino.
fn falla(codigo: &'static str, mensaje: &'static str) -> ValidationError {
    let mut e = ValidationError::new(codigo);
    e.message = Some(mensaje.into());
    e
}

/// Envuelve un `ValidationError` en un `ValidationErrors` de campo único.
/// Se usa en el `impl Validate` de cada wrapper; el `Input` usa `check` directo
/// para que el mensaje quede bajo el nombre del campo original.
fn bajo_campo(campo: &'static str, e: ValidationError) -> ValidationErrors {
    let mut errores = ValidationErrors::new();
    errores.add(campo, e);
    errores
}

/// Nombre de usuario único, ya recortado, de 3 a 30 caracteres.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Username(pub String);

impl<'de> Deserialize<'de> for Username {
    fn deserialize<D>(d: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        Ok(Username(String::deserialize(d)?.trim().to_string()))
    }
}

impl Username {
    /// Revisa el largo; la usa el `Input` y el `impl Validate` de abajo.
    pub fn check(v: &Username) -> Result<(), ValidationError> {
        // `chars()` y no `len()`: el límite es en caracteres, como antes.
        let largo = v.0.chars().count();
        if (3..=30).contains(&largo) {
            Ok(())
        } else {
            Err(falla("length", "el usuario mide 3 a 30 caracteres"))
        }
    }

    /// Saca el valor ya normalizado para guardarlo o compararlo.
    pub fn into_inner(self) -> String {
        self.0
    }
}

impl Validate for Username {
    fn validate(&self) -> Result<(), ValidationErrors> {
        Self::check(self).map_err(|e| bajo_campo("value", e))
    }
}

/// Correo único, ya recortado y en minúsculas.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Email(pub String);

impl<'de> Deserialize<'de> for Email {
    fn deserialize<D>(d: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        Ok(Email(
            String::deserialize(d)?.trim().to_lowercase(),
        ))
    }
}

impl Email {
    /// Revisa el formato; la usa el `Input` y el `impl Validate` de abajo.
    pub fn check(v: &Email) -> Result<(), ValidationError> {
        if v.0.validate_email() {
            Ok(())
        } else {
            Err(falla("email", "dirección inválida"))
        }
    }

    /// Saca el valor ya normalizado para guardarlo o compararlo.
    pub fn into_inner(self) -> String {
        self.0
    }
}

impl Validate for Email {
    fn validate(&self) -> Result<(), ValidationErrors> {
        Self::check(self).map_err(|e| bajo_campo("value", e))
    }
}

/// Clave en claro, tal cual vino: se hashea en el service y nunca se devuelve.
/// A propósito no implementa `Serialize`: no sale en ninguna respuesta.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Password(pub String);

impl<'de> Deserialize<'de> for Password {
    fn deserialize<D>(d: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        Ok(Password(String::deserialize(d)?))
    }
}

impl Password {
    /// Pide 8 caracteres como mínimo; la usa el `Input` y el `impl Validate`.
    pub fn check(v: &Password) -> Result<(), ValidationError> {
        if v.0.chars().count() >= 8 {
            Ok(())
        } else {
            Err(falla("length", "la clave mide 8 como mínimo"))
        }
    }

    /// Saca el claro para hashearlo en el service; no se guarda ni se devuelve.
    pub fn into_inner(self) -> String {
        self.0
    }
}

impl Validate for Password {
    fn validate(&self) -> Result<(), ValidationErrors> {
        Self::check(self).map_err(|e| bajo_campo("value", e))
    }
}

/// Nombre de pila, ya recortado, de 1 a 100 caracteres.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PersonName(pub String);

impl<'de> Deserialize<'de> for PersonName {
    fn deserialize<D>(d: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        Ok(PersonName(String::deserialize(d)?.trim().to_string()))
    }
}

impl PersonName {
    /// Revisa el largo; la usa el `Input` y el `impl Validate` de abajo.
    pub fn check(v: &PersonName) -> Result<(), ValidationError> {
        let largo = v.0.chars().count();
        if (1..=100).contains(&largo) {
            Ok(())
        } else {
            Err(falla("length", "el nombre mide 1 a 100 caracteres"))
        }
    }

    /// Saca el valor ya normalizado para guardarlo.
    pub fn into_inner(self) -> String {
        self.0
    }
}

impl Validate for PersonName {
    fn validate(&self) -> Result<(), ValidationErrors> {
        Self::check(self).map_err(|e| bajo_campo("value", e))
    }
}

/// Lista de nombres ya limpia (recorta cada elemento y descarta vacíos),
/// con un mínimo según uso y un tope de 10.
/// `MIN` es el mínimo de elementos: 0 para segundos nombres, 1 para apellidos.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct NameList<const MIN: usize>(pub Vec<String>);

/// Segundos nombres en orden; puede venir vacía.
pub type MiddleNames = NameList<0>;
/// Apellidos en orden; al menos uno.
pub type LastNames = NameList<1>;

impl<'de, const MIN: usize> Deserialize<'de> for NameList<MIN> {
    fn deserialize<D>(d: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        Ok(NameList(
            Vec::<String>::deserialize(d)?
                .into_iter()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect(),
        ))
    }
}

impl<const MIN: usize> Default for NameList<MIN> {
    fn default() -> Self {
        NameList(Vec::new())
    }
}

impl<const MIN: usize> NameList<MIN> {
    /// Revisa el largo; la usa el `Input` y el `impl Validate` de abajo.
    /// El mensaje es el histórico de cada uso, no uno genérico.
    pub fn check(v: &NameList<MIN>) -> Result<(), ValidationError> {
        let largo = v.0.len();
        if (MIN..=10).contains(&largo) {
            Ok(())
        } else if MIN == 0 {
            Err(falla("length", "como mucho 10 segundos nombres"))
        } else {
            Err(falla("length", "de 1 a 10 apellidos"))
        }
    }

    /// Saca la lista ya limpia para guardarla.
    pub fn into_inner(self) -> Vec<String> {
        self.0
    }
}

impl<const MIN: usize> Validate for NameList<MIN> {
    fn validate(&self) -> Result<(), ValidationErrors> {
        Self::check(self).map_err(|e| bajo_campo("value", e))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Cada wrapper parsea lo válido y rechaza lo inválido con el mensaje
    // histórico; si cambia un mensaje, se entera el registro.

    #[test]
    fn username_recorta_y_pide_3_a_30() {
        let v: Username = serde_json::from_str(r#""  juan  ""#).unwrap();
        assert_eq!(v.0, "juan");
        assert!(v.validate().is_ok());
        let v: Username = serde_json::from_str(r#""ab""#).unwrap();
        let e = v.validate().unwrap_err().to_string();
        assert!(e.contains("el usuario mide 3 a 30 caracteres"), "{e}");
    }

    #[test]
    fn email_pasa_a_minusculas_y_pide_formato() {
        let v: Email = serde_json::from_str(r#""  Juan@Ejemplo.COM  ""#).unwrap();
        assert_eq!(v.0, "juan@ejemplo.com");
        assert!(v.validate().is_ok());
        let v: Email = serde_json::from_str(r#""no-es-mail""#).unwrap();
        let e = v.validate().unwrap_err().to_string();
        assert!(e.contains("dirección inválida"), "{e}");
    }

    #[test]
    fn password_pide_8_sin_normalizar() {
        let v: Password = serde_json::from_str(r#""clave1234""#).unwrap();
        assert!(v.validate().is_ok());
        let v: Password = serde_json::from_str(r#""corta""#).unwrap();
        let e = v.validate().unwrap_err().to_string();
        assert!(e.contains("la clave mide 8 como mínimo"), "{e}");
    }

    #[test]
    fn nombre_recorta_y_pide_1_a_100() {
        let v: PersonName = serde_json::from_str(r#""  Ana  ""#).unwrap();
        assert_eq!(v.0, "Ana");
        assert!(v.validate().is_ok());
        let v: PersonName = serde_json::from_str(r#""   ""#).unwrap();
        let e = v.validate().unwrap_err().to_string();
        assert!(e.contains("el nombre mide 1 a 100 caracteres"), "{e}");
    }

    #[test]
    fn listas_limpian_y_respetan_minimo_y_tope() {
        let v: MiddleNames = serde_json::from_str(r#"["  ", "Sol"]"#).unwrap();
        assert_eq!(v.0, vec!["Sol".to_string()]);
        assert!(v.validate().is_ok());
        let vacia: MiddleNames = serde_json::from_str(r#"[]"#).unwrap();
        assert!(vacia.validate().is_ok());
        let vacia: LastNames = serde_json::from_str(r#"["  "]"#).unwrap();
        assert!(vacia.0.is_empty());
        let e = vacia.validate().unwrap_err().to_string();
        assert!(e.contains("de 1 a 10 apellidos"), "{e}");
        let muchos = format!(
            "[{}]",
            (0..11).map(|i| format!(r#""n{i}""#)).collect::<Vec<_>>().join(",")
        );
        let v: MiddleNames = serde_json::from_str(&muchos).unwrap();
        let e = v.validate().unwrap_err().to_string();
        assert!(e.contains("como mucho 10 segundos nombres"), "{e}");
    }

    #[test]
    fn input_rechaza_igual_que_antes() {
        // El 400 tiene que decir exactamente lo mismo que con los campos planos.
        use crate::modules::auth::register::Input;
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
        // Y lo válido sigue pasando con las normalizaciones aplicadas.
        let input: Input = serde_json::from_str(
            r#"{"username":"  juan  ","email":"  Juan@Ejemplo.COM  ","password":"clave1234","first_name":"  Juan  ","middle_names":["  ","Sol"],"last_names":[" Perez "]}"#,
        )
        .unwrap();
        assert!(input.validate().is_ok());
        assert_eq!(input.username.0, "juan");
        assert_eq!(input.email.0, "juan@ejemplo.com");
        assert_eq!(input.middle_names.0, vec!["Sol".to_string()]);
    }
}
