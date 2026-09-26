//! Posición en el tablero: coordenadas del papelito en píxeles.
//! El tablero es común pero cada papelito lo mueve solo su autor.

use serde::Deserialize;
use utoipa::ToSchema;
use validator::Validate;

/// Entrada de `PATCH /postas/{id}/posicion`: a dónde queda el papelito.
#[derive(Deserialize, Debug, Validate, ToSchema)]
#[schema(as = PosicionInput)]
pub struct Input {
    /// Coordenada X en px (-100000 a 100000, mundo infinito).
    #[validate(range(min = -100000.0, max = 100000.0))]
    pub x: f64,
    /// Coordenada Y en px (-100000 a 100000, mundo infinito).
    #[validate(range(min = -100000.0, max = 100000.0))]
    pub y: f64,
}
