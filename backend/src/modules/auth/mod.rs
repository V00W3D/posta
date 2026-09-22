// TYPE: Functional
// ROLE: Módulo auth — concatena las rutas de sus endpoints.
// RESPONSIBILITY: Cada endpoint vive en su propio archivo (contrato+service+ruta).

pub mod register;

use crate::utils::routes::Entry;

pub fn routes() -> Vec<Entry> {
    vec![
        register::route(),
        // login::route(), logout::route() cuando se migren
    ]
}
