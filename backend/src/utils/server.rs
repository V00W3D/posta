use actix_cors::Cors;
use actix_web::{App, HttpServer};

use crate::config::DEFAULT_ORIGINS;

/// `Cache-Control: no-store` en toda respuesta: la API es dinámica y de
/// tiempo real, nada es cacheable por intermediarios. Solo header, sin tocar
/// bodies ni status.
pub fn no_cache() -> actix_web::middleware::DefaultHeaders {
    actix_web::middleware::DefaultHeaders::new()
        .add((actix_web::http::header::CACHE_CONTROL, "no-store"))
}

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
        let mut cors = Cors::default()
            .allow_any_method()
            .allow_any_header()
            .supports_credentials();
        for o in &origins {
            cors = cors.allowed_origin(o);
        }
        App::new()
            .wrap(cors)
            .wrap(no_cache())
            .wrap(crate::utils::request_id::RequestId)
            .wrap(crate::utils::limites::Timeouts)
            .configure(configure.clone())
    })
    .bind(bind_addr)?
    .run()
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use actix_web::{test, web, App};

    /// Toda respuesta lleva `Cache-Control: no-store` (éxito y error).
    #[actix_web::test]
    async fn no_store_en_ok_y_error() {
        let app = test::init_service(
            App::new().wrap(no_cache()).route(
                "/x",
                web::get().to(|| async {
                    actix_web::HttpResponse::Ok().body("hola")
                }),
            ),
        )
        .await;
        let req = test::TestRequest::get().uri("/x").to_request();
        let resp = test::call_service(&app, req).await;
        assert_eq!(
            resp.headers()
                .get(actix_web::http::header::CACHE_CONTROL)
                .and_then(|v| v.to_str().ok()),
            Some("no-store")
        );
        let req = test::TestRequest::get().uri("/no-existe").to_request();
        let resp = test::call_service(&app, req).await;
        assert_eq!(
            resp.headers()
                .get(actix_web::http::header::CACHE_CONTROL)
                .and_then(|v| v.to_str().ok()),
            Some("no-store")
        );
    }
}
