//! Cartelera: publica, lista, resuelve y archiva postas, más el catálogo
//! de categorías y la verificación de zona. Cada endpoint reparte su caso
//! en `contracts` (Input+Output, ToSchema y validación), `services`
//! (execute) y `controllers` (ruta del registro único); `store.rs` es la
//! puerta de persistencia compartida del dominio.

pub mod contracts;
pub mod controllers;
pub mod services;
pub mod store;

use crate::modules::postas::controllers::{
    borrar_route, categorias_route, crear_route, detalle_route, editar_route, encuentro_route,
    listar_route, mensaje_crear_route, mensaje_listar_route, plantilla_route, posicion_route,
    reservar_route, resolver_route, vivo_route, zona_route, zonas_route,
};
use crate::utils::routes::{Entry, group};

/// Nombre del módulo para agrupar sus rutas en el banner.
pub const MODULE: &str = "postas";

/// Registra las seis rutas de la cartelera en el registro único.
pub fn routes() -> Vec<Entry> {
    group(
        MODULE,
        vec![
            listar_route(),
            detalle_route(),
            crear_route(),
            editar_route(),
            posicion_route(),
            reservar_route(),
            resolver_route(),
            vivo_route(),
            borrar_route(),
            mensaje_listar_route(),
            mensaje_crear_route(),
            encuentro_route(),
            categorias_route(),
            plantilla_route(),
            zona_route(),
            zonas_route(),
        ],
    )
}
