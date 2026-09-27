pub mod contracts;
pub mod controllers;
pub mod services;
pub mod users;

use crate::modules::auth::controllers::recovery;
use crate::modules::auth::controllers::{
    login_route, logout_route, refresh_route, register_route, verify_routes,
};
use crate::utils::routes::Entry;

/// Nombre del módulo para agrupar sus rutas en el banner.
pub const MODULE: &str = "auth";

pub fn routes() -> Vec<Entry> {
    let mut out = vec![
        register_route(),
        login_route(),
        logout_route(),
        refresh_route(),
    ];
    out.extend(verify_routes());
    out.extend(recovery::routes());
    out
}
