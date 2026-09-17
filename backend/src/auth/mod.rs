// TYPE: Functional
// ROLE: Módulo de autenticación — rutas de auth.
// RESPONSIBILITY: Exponer rutas de autenticación.
// MAIN OPERATION: routes() — retorna Router con POST /register, /login, /logout.

pub mod helpers;
pub mod login;
pub mod logout;
pub mod middleware;
pub mod register;

use axum::Router;

pub fn routes() -> Router {
    r!(
        ("POST", "/register", register::handler),
        ("POST", "/login",    login::handler),
        ("POST", "/logout",   logout::handler)
    )
}
