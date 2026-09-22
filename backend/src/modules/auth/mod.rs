// TYPE: Functional
// ROLE: Módulo auth — expone sus rutas al registro único.
// RESPONSIBILITY: Devolver sus Entry (método+ruta+acceso+descripción+handler).

pub mod contracts {
    pub mod register;
}
pub mod handlers {
    pub mod register;
}
pub mod services {
    pub mod register;
}

use crate::utils::logfmt::Access;
use crate::utils::routes::{Entry, post};

pub fn routes() -> Vec<Entry> {
    vec![
        post("/register", Access::Public, "Registro de usuario", handlers::register::handle),
        // login, logout se agregan igual cuando se migren
    ]
}
