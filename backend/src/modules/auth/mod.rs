// TYPE: Functional
// ROLE: Módulo auth — expone rutas de register/login/logout.
// RESPONSIBILITY: Registrar handlers en actix ServiceConfig (reemplaza routes/*).

pub mod contracts {
    pub mod register;
}
pub mod handlers {
    pub mod register;
}
pub mod services {
    pub mod register;
}

use actix_web::web;

pub fn routes(cfg: &mut web::ServiceConfig) {
    cfg.route("/register", web::post().to(handlers::register::handle));
    // login, logout se agregan igual cuando se migren
}
