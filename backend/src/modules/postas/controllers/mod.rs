pub mod borrar;
pub mod categorias;
pub mod crear;
pub mod detalle;
pub mod editar;
pub mod listar;
pub mod resolver;
pub mod zona;
pub mod zonas;

pub use borrar::route as borrar_route;
pub use categorias::route as categorias_route;
pub use crear::route as crear_route;
pub use detalle::route as detalle_route;
pub use editar::route as editar_route;
pub use listar::route as listar_route;
pub use resolver::route as resolver_route;
pub use zona::route as zona_route;
pub use zonas::route as zonas_route;
