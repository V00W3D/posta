// TYPE: Functional
// ROLE: Montaje de rutas — del contrato al Router, sin macros.
// RESPONSIBILITY: Elegir el routing por método, montar contracts y planos,
//                  y el builder Routes para componer todo con Rust normal.
// DEFINES: by_method, mount_contract, mount_auth_contract, mount_plain, Routes.

use axum::{
    Router,
    handler::Handler,
    routing::{MethodRouter, delete, get, patch, post, put},
};

use super::{AuthContract, Contract};
use super::handler::{AuthContractHandler, ContractHandler, Traced};
use super::trace::Show;

/// El match de método, una sola vez. H llega concreto al call site.
fn by_method<H, T>(method: &'static str, handler: H) -> MethodRouter
where
    H: Handler<T, ()>,
    T: 'static,
{
    match method {
        "GET" => get(handler),
        "POST" => post(handler),
        "PUT" => put(handler),
        "PATCH" => patch(handler),
        "DELETE" => delete(handler),
        other => panic!("método HTTP no soportado: {other}"),
    }
}

/// Monta un Contract. En el call site el tipo ya es concreto.
pub fn mount_contract<C: Contract>() -> Router {
    Router::new().route(C::PATH, by_method(C::METHOD, ContractHandler::<C>::new()))
}

/// Monta un AuthContract. Misma razón que mount_contract.
pub fn mount_auth_contract<C: AuthContract>() -> Router {
    Router::new().route(
        C::PATH,
        by_method(C::METHOD, AuthContractHandler::<C>::new()),
    )
}

/// Monta un handler plano con traza: inicio, output (o `Output:-`),
/// ESTADO por código HTTP y Tiempo. El handler no toca nada de esto;
/// como mucho loguea su input con una línea `note()`.
pub fn mount_plain<H, T>(
    method: &'static str,
    path: &'static str,
    show: Show,
    handler: H,
) -> Router
where
    H: Handler<T, ()>,
    T: 'static,
{
    Router::new().route(
        path,
        by_method(method, Traced::new(method, path, show, handler)),
    )
}

// ── Builder de rutas (Rust normal, 0 macros) ──────────────────────

/// Compone el Router encadenando rutas y sub-routers:
///
/// ```ignore
/// Routes::new()
///     .at("GET", "/health", health)
///     .merge(api_routes)
///     .build()
/// ```
pub struct Routes(Router);

impl Routes {
    pub fn new() -> Self {
        Self(Router::new())
    }

    /// Una ruta: método + path del contrato + handler.
    pub fn at<H, T>(self, method: &'static str, path: &'static str, handler: H) -> Self
    where
        H: Handler<T, ()>,
        T: 'static,
    {
        Self(self.0.route(path, by_method(method, handler)))
    }

    /// Un sub-router ya montado.
    pub fn merge(self, router: Router) -> Self {
        Self(self.0.merge(router))
    }

    pub fn build(self) -> Router {
        self.0
    }
}

impl Default for Routes {
    fn default() -> Self {
        Self::new()
    }
}
