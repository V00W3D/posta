use actix_cors::Cors;
use actix_web::{App, HttpServer};

use crate::config::DEFAULT_ORIGINS;

/// Levanta actix en `bind_addr` con el CORS dado y monta `configure`.
/// Sin orígenes configurados usa los locales del 1420; nunca abre todo.
pub async fn run<F>(bind_addr: &str, cors_origins: Vec<String>, configure: F) -> std::io::Result<()>
where
    F: Fn(&mut actix_web::web::ServiceConfig) + Send + Clone + 'static,
{
    tracing::info!("API escuchando en {bind_addr}");
    let origins = if cors_origins.is_empty() {
        DEFAULT_ORIGINS.iter().map(|s| s.to_string()).collect()
    } else {
        cors_origins.clone()
    };
    HttpServer::new(move || {
        let mut cors = Cors::default().allow_any_method().allow_any_header();
        for o in &origins {
            cors = cors.allowed_origin(o);
        }
        App::new()
            .wrap(cors)
            .wrap(crate::utils::request_id::RequestId)
            .wrap(crate::utils::limites::Timeouts)
            .configure(configure.clone())
    })
    .bind(bind_addr)?
    .run()
    .await
}
