// TYPE: Functional
// ROLE: Módulo health — expone GET y HEAD /.
// RESPONSIBILITY: Registrar la ruta de salud en el registro único.

pub mod contracts {
    pub mod health;
}
pub mod handlers {
    pub mod health;
}

use crate::utils::logfmt::Access;
use crate::utils::routes::{Entry, get, head};

pub fn routes() -> Vec<Entry> {
    vec![
        get(
            "/",
            Access::Public,
            "Salud del servicio y la base",
            None,
            &[(200, "Health"), (503, "Health")],
            handlers::health::handle,
        ),
        head(
            "/",
            Access::Public,
            "Salud del servicio y la base",
            None,
            &[(200, "Health"), (503, "Health")],
            handlers::health::handle,
        ),
    ]
}
