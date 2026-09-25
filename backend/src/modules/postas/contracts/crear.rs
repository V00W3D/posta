//! Entrada para crear una posta: lo que el vecino publica en la cartelera.
//! Recorta textos al deserializar y valida los límites del dominio
//! (`frontend/src/lib/domain/posta.ts`): título 3–120, cuerpo hasta 2000,
//! lat/lng en rangos. La categoría viaja como slug del catálogo.

use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

fn recorta<'de, D>(d: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    String::deserialize(d).map(|s| s.trim().to_string())
}

fn recorta_opt<'de, D>(d: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Option::<String>::deserialize(d).map(|o| {
        o.map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    })
}

/// Datos para publicar una posta. Solo `categoria` y `titulo` son
/// obligatorios; `lat` y `lng` van juntos o no van.
#[derive(Deserialize, Debug, Validate, ToSchema)]
#[schema(as = PostaInput)]
pub struct Input {
    /// Slug de categoría del catálogo (`GET /categorias`).
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 1, message = "la categoría es obligatoria"))]
    pub categoria: String,
    /// Título de 3 a 120 caracteres.
    #[serde(deserialize_with = "recorta")]
    #[validate(length(min = 3, max = 120, message = "el título mide 3 a 120 caracteres"))]
    pub titulo: String,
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
    /// Cómo se resuelve: `consenso`, `claim`, `expira` (default) o `fija` (no expira).
    #[serde(default, deserialize_with = "recorta_opt")]
    pub regla_resolucion: Option<String>,
    /// Items estructurados de la posta (se guardan en `posta_items`).
    /// Cada uno trae kind (location|date|url|image|attribute), label y data
    /// libre; la plantilla de la categoría exige los kinds requeridos.
    #[serde(default)]
    pub items: Option<Vec<PostaItemInput>>,
    /// Estilo visual del papelito (borde/intensidad/textura/fuente);
    /// ausente = defaults. Valores fuera de lista son 400.
    #[serde(default)]
    pub estilo: Option<serde_json::Value>,
}

/// Un item estructurado del alta: kind más payload libre.
#[derive(Deserialize, Debug, ToSchema)]
#[schema(as = PostaItemInput)]
pub struct PostaItemInput {
    /// Kind del item: location, date, url, image o attribute.
    pub kind: String,
    /// Etiqueta visible del item.
    #[serde(default)]
    pub label: Option<String>,
    /// Payload libre según el kind (ej. attribute: {key, value}).
    #[serde(default)]
    pub data: serde_json::Value,
}
