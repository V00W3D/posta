// TYPE: Functional
// ROLE: Registro único de rutas — montar e imprimir no pueden divergir.
// RESPONSIBILITY: Definir RouteSpec y Entry, helpers get/post/patch/delete y mount.
// MAIN OPERATION: all_routes().

use actix_web::{FromRequest, Handler, Responder, Route, web};
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::utils::error::AppError;
use crate::utils::logfmt::{Access, RouteSpec};
use crate::utils::res;

pub type Entry = (RouteSpec, Route);

fn entry<F, A>(
    method: &'static str,
    path: &'static str,
    access: Access,
    about: &'static str,
    handler: F,
) -> Entry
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
    (
        RouteSpec {
            method,
            path,
            access,
            about,
        },
        route,
    )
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
pub fn head<F, A>(path: &'static str, access: Access, about: &'static str, h: F) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    (
        RouteSpec {
            method: "HEAD",
            path,
            access,
            about,
        },
        web::head().to(h),
    )
}

pub fn mount(cfg: &mut web::ServiceConfig, entries: Vec<Entry>) {
    for (spec, route) in entries {
        cfg.route(spec.path, route);
    }
}

// Endpoint que crea: recibe el service pelado (validate + 201 van adentro).
// La ruta queda: created("/register", Access::Public, "...", execute)
pub fn created<I, O, F, Fut>(
    path: &'static str,
    access: Access,
    about: &'static str,
    service: F,
) -> Entry
where
    I: Validate + for<'de> Deserialize<'de> + 'static,
    O: Serialize + 'static,
    F: Fn(I) -> Fut + Clone + Send + Sync + 'static,
    Fut: std::future::Future<Output = Result<O, AppError>> + 'static,
{
    let h = move |b: web::Json<I>| {
        let service = service.clone();
        async move {
            let input = b.into_inner();
            input.validate()?;
            Ok::<_, AppError>(res::status(201).json(service(input).await?))
        }
    };
    (
        RouteSpec { method: "POST", path, access, about },
        web::post().to(h),
    )
}

use crate::modules::{auth, health};

pub fn all_routes() -> Vec<Entry> {
    let mut out = auth::routes();
    out.extend(health::routes());
    out
}
