//! Entrada para editar una posta propia: todos los campos son opcionales
//! y solo los presentes se tocan. Reusa los límites de crear (título 3–120,
//! cuerpo hasta 2000, lat/lng en rangos y juntos); `resolved` no va por acá.

use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

fn recorta_opt<'de, D>(d: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Option::<String>::deserialize(d).map(|o| {
        o.map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    })
}

/// Lo que el autor puede cambiar de su posta. Sin campos es 400.
#[derive(Deserialize, Debug, Default, Validate, ToSchema)]
#[schema(as = EditarPostaInput)]
pub struct Input {
    /// Slug de categoría del catálogo (`GET /categorias`).
    #[serde(default, deserialize_with = "recorta_opt")]
    #[validate(length(min = 1, message = "la categoría es obligatoria"))]
    pub categoria: Option<String>,
    /// Título de 3 a 120 caracteres.
    #[serde(default, deserialize_with = "recorta_opt")]
    #[validate(length(min = 3, max = 120, message = "el título mide 3 a 120 caracteres"))]
    pub titulo: Option<String>,
    /// Cuerpo de hasta 2000 caracteres.
    #[serde(default, deserialize_with = "recorta_opt")]
    #[validate(length(max = 2000, message = "el cuerpo mide 2000 como máximo"))]
    pub cuerpo: Option<String>,
    /// Etiqueta libre del vecino.
    #[serde(default, deserialize_with = "recorta_opt")]
    pub tag: Option<String>,
    /// Foto opcional (URL http/https).
    #[serde(default, deserialize_with = "recorta_opt")]
    #[validate(url(message = "la foto tiene que ser una URL válida"))]
    pub foto: Option<String>,
    /// Zona declarada por el vecino (texto libre).
    #[serde(default, deserialize_with = "recorta_opt")]
    pub zone: Option<String>,
    /// Latitud (-90 a 90); solo vale junto a `lng`.
    #[validate(range(min = -90.0, max = 90.0, message = "lat fuera de rango"))]
    pub lat: Option<f64>,
    /// Longitud (-180 a 180); solo vale junto a `lat`.
    #[validate(range(min = -180.0, max = 180.0, message = "lng fuera de rango"))]
    pub lng: Option<f64>,
    /// Estilo visual del papelito; ausente = se conserva. Fuera de lista es 400.
    #[serde(default)]
    pub estilo: Option<serde_json::Value>,
}

impl Input {
    /// True si no trae nada para cambiar.
    pub fn vacia(&self) -> bool {
        self.categoria.is_none()
            && self.titulo.is_none()
            && self.cuerpo.is_none()
            && self.tag.is_none()
            && self.foto.is_none()
            && self.zone.is_none()
            && self.lat.is_none()
            && self.lng.is_none()
            && self.estilo.is_none()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // El input vacío se detecta para responder 400.
    #[test]
    fn vacia_sin_campos() {
        let input = Input::default();
        assert!(input.vacia());
        assert!(input.validate().is_ok());
    }

    // Los límites son los de crear: título corto y cuerpo largo fallan.
    #[test]
    fn limites_iguales_a_crear() {
        let mala = Input {
            titulo: Some("ab".to_string()),
            cuerpo: Some("x".repeat(2001)),
            lat: Some(100.0),
            ..Input::default()
        };
        assert!(mala.validate().is_err());
        let buena = Input {
            titulo: Some("Vendo bici".to_string()),
            lat: Some(-26.8),
            lng: Some(-65.2),
            ..Input::default()
        };
        assert!(buena.validate().is_ok());
        assert!(!buena.vacia());
    }
}
