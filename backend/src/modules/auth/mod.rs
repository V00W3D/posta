pub mod contracts;
pub mod controllers;
pub mod services;
pub mod users;

use crate::modules::auth::controllers::Register;
use crate::utils::routes::{Entry, endpoint_of};

/// Nombre del módulo para agrupar sus rutas en el banner.
pub const MODULE: &str = "auth";

pub fn routes() -> Vec<Entry> {
    vec![
        endpoint_of::<Register>(),
        // login::route(), logout::route() cuando se migren
    ]
}
