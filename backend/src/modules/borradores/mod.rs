pub mod contracts;
pub mod controllers;
pub mod services;

use crate::utils::routes::{Entry, group};

/// Nombre del módulo para agrupar sus rutas en el banner.
pub const MODULE: &str = "borradores";

/// Registra las cuatro rutas del motor conversacional en el registro único.
pub fn routes() -> Vec<Entry> {
    group(
        MODULE,
        vec![
            controllers::crear_route(),
            controllers::turno_route(),
            controllers::publicar_route(),
            controllers::descartar_route(),
        ],
    )
}
