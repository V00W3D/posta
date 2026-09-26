//! Posición en el tablero: coordenadas del papelito en píxeles.
//! El tablero es común pero cada papelito lo mueve solo su autor.

use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

/// Entrada de `PATCH /postas/{id}/posicion`: a dónde queda el papelito.
#[derive(Deserialize, Debug, Validate, ToSchema)]
#[schema(as = PosicionInput)]
pub struct Input {
    /// Coordenada X en px (0 a 5000).
    #[validate(range(min = 0.0, max = 5000.0))]
    pub x: f64,
    /// Coordenada Y en px (0 a 5000).
    #[validate(range(min = 0.0, max = 5000.0))]
    pub y: f64,
}
