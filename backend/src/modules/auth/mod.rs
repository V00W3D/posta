pub mod contracts;
pub mod controllers;
pub mod services;
pub mod users;

use crate::modules::auth::controllers::{Register, login_route, logout_route, verify_routes};
use crate::modules::auth::controllers::recovery;
use crate::utils::routes::{Entry, endpoint_of};

/// Nombre del módulo para agrupar sus rutas en el banner.
pub const MODULE: &str = "auth";

pub fn routes() -> Vec<Entry> {
    let mut out = vec![endpoint_of::<Register>(), login_route(), logout_route()];
    out.extend(verify_routes());
    out.extend(recovery::routes());
    out
}
