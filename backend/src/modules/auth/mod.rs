// TYPE: Functional
// ROLE: Módulo auth — expone sus rutas al registro único.
// RESPONSIBILITY: Cada endpoint es 1 línea funcional: valida, ejecuta, responde.

pub mod contracts {
    pub mod register;
}
pub mod services {
    pub mod register;
}

use contracts::register::Input;
use services::register::execute;

use crate::utils::handler;
use crate::utils::logfmt::Access;
use crate::utils::req;
use crate::utils::routes::{Entry, post};

pub fn routes() -> Vec<Entry> {
    vec![
        // 1 línea funcional: el handler vive acá, valida + ejecuta + 201.
        post("/register", Access::Public, "Registro de usuario", |b: req::Body<Input>| handler::created(b, execute)),
        // login, logout se agregan igual cuando se migren
    ]
}
