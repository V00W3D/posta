// TYPE: Functional
// ROLE: Servidor vago estilo Express.
// RESPONSIBILITY: run(host, port, |cfg| cfg.route(...)) sin ceremonia.

use actix_cors::Cors;
use actix_web::{App, HttpServer};

pub async fn run<F>(bind_addr: &str, cors_origins: Vec<String>, configure: F) -> std::io::Result<()>
where
    F: Fn(&mut actix_web::web::ServiceConfig) + Send + Clone + 'static,
{
    tracing::info!("API escuchando en {bind_addr}");
    let origins = cors_origins.clone();
    HttpServer::new(move || {
        let mut cors = Cors::default().allow_any_method().allow_any_header();
        for o in &origins {
            cors = cors.allowed_origin(o);
        }
        // Si no hay orígenes, permitir cualquiera en dev (fallback)
        let cors = if origins.is_empty() {
            Cors::default()
                .allow_any_origin()
                .allow_any_method()
                .allow_any_header()
        } else {
            cors
        };
        App::new().wrap(cors).configure(configure.clone())
    })
    .bind(bind_addr)?
    .run()
    .await
}
