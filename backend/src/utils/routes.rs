// TYPE: Functional
// ROLE: Registro único de rutas — montar e imprimir no pueden divergir.
// RESPONSIBILITY: Definir RouteSpec y Entry, helpers get/post/patch/delete y mount.
// MAIN OPERATION: all_routes().

use actix_web::{FromRequest, Handler, Responder, Route, web};

use crate::utils::logfmt::{Access, RouteSpec};

pub type Entry = (RouteSpec, Route);

fn entry<F, A>(method: &'static str, path: &'static str, access: Access, about: &'static str, handler: F) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    let route = match method {
        "GET" => web::get().to(handler),
        "POST" => web::post().to(handler),
        "PATCH" => web::patch().to(handler),
        "DELETE" => web::delete().to(handler),
        _ => web::route().to(handler),
    };
    (RouteSpec { method, path, access, about }, route)
}

pub fn get<F, A>(path: &'static str, access: Access, about: &'static str, h: F) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("GET", path, access, about, h)
}
pub fn post<F, A>(path: &'static str, access: Access, about: &'static str, h: F) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("POST", path, access, about, h)
}
pub fn patch<F, A>(path: &'static str, access: Access, about: &'static str, h: F) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("PATCH", path, access, about, h)
}
pub fn delete<F, A>(path: &'static str, access: Access, about: &'static str, h: F) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("DELETE", path, access, about, h)
}

pub fn mount(cfg: &mut web::ServiceConfig, entries: Vec<Entry>) {
    for (spec, route) in entries {
        cfg.route(spec.path, route);
    }
}

use crate::modules::auth::handlers::register::handle as register_handle;
use crate::server::health;

pub fn all_routes() -> Vec<Entry> {
    vec![
        get("/", Access::Public, "Estado de salud del backend", health),
        post("/register", Access::Public, "Registro de usuario", register_handle),
        // TODO: migrar login, logout, postas, etc.
    ]
}
