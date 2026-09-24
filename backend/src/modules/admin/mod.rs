//! Administración: lista, cambio de rol y baja lógica de usuarios.
//! Las tres rutas exigen `AdminUser`; la persistencia va en `services.rs`.

pub mod contracts;
pub mod controllers;
pub mod services;

pub use contracts::{CambiarRolInput, ListaQuery, UserRow};

use crate::utils::routes::{Entry, group};

/// Nombre del módulo para agrupar sus rutas en el banner.
pub const MODULE: &str = "admin";

/// Registra las tres rutas de administración en el registro único.
pub fn routes() -> Vec<Entry> {
    group(MODULE, controllers::routes())
}
