// TYPE: Functional
// ROLE: Módulo de autenticación — registra, loguea, desloguea y extrae sesión.
// RESPONSIBILITY: Router de auth, extractor AuthUser y helpers.
// MAIN OPERATION: router() — monta POST /auth/{register,login,logout}.

pub mod helpers;
pub mod login;
pub mod logout;
pub mod middleware;
pub mod register;

use axum::Router;

pub fn router() -> Router<crate::AppState> {
    Router::new()
        .route("/register", axum::routing::post(register::handler))
        .route("/login", axum::routing::post(login::handler))
        .route("/logout", axum::routing::post(logout::handler))
        .layer(axum::middleware::from_fn(inject_pool))
}

async fn inject_pool(
    req: axum::http::Request<axum::body::Body>,
    next: axum::middleware::Next,
) -> axum::response::Response {
    let mut req = req;
    req.extensions_mut().insert(crate::db::POOL.clone());
    next.run(req).await
}
