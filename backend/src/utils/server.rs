// TYPE: Functional
// ROLE: Servidor vago estilo Express.
// RESPONSIBILITY: run(host, port, |cfg| cfg.route(...)) sin ceremonia.

use actix_cors::Cors;
use actix_web::{App, HttpServer};

pub async fn run<F>(host: &str, port: u16, configure: F) -> std::io::Result<()>
where
    F: Fn(&mut actix_web::web::ServiceConfig) + Send + Clone + 'static,
{
    let bind = format!("{host}:{port}");
    tracing::info!("API escuchando en {bind}");
    HttpServer::new(move || {
        let cors = Cors::default().allow_any_origin().allow_any_method().allow_any_header();
        App::new().wrap(cors).configure(configure.clone())
    })
    .bind(&bind)?
    .run()
    .await
}
