// TYPE: Functional
// ROLE: Módulo de autenticación — rutas de auth.
// RESPONSIBILITY: Exponer rutas de auth, inyectar pool en requests.
// MAIN OPERATION: rutas() — retorna Router con POST /register, /login, /logout.

pub mod helpers;
pub mod login;
pub mod logout;
pub mod middleware;
pub mod register;

use axum::Router;

pub fn rutas() -> Router {
    r!(
        ("POST", "/register", register::handler),
        ("POST", "/login",    login::handler),
        ("POST", "/logout",   logout::handler)
    )
}
