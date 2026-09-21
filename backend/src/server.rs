// TYPE: Functional
// ROLE: Servidor Actix ultra vago — sin let, sin json!, solo objetos Rust.
// RESPONSIBILITY: Exponer /health con sintaxis Express y delegar el resto.
// MAIN OPERATION: serve().

use actix_web::web;
use serde::Serialize;

use crate::db;
use crate::utils::{config, response, server};

#[derive(Serialize)]
struct Health {
    status: &'static str,
    db: bool,
}

async fn health() -> impl actix_web::Responder {
    // sin let client = db::pool(); — directo db::query()
    let ok = db::query("SELECT 1", &[]).await.is_ok();
    let body = Health { status: if ok { "ok" } else { "degraded" }, db: ok };
    if ok {
        response::status(200).json(body)
    } else {
        response::status(503).json(body)
    }
}

pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    // sin let cfg = Config::load(); — directo config::get()
    crate::db::init(config::get()).await?;
    tracing::info!("Postgres conectado");

    server::run("127.0.0.1", 8080, |cfg| {
        cfg.route("/health", web::get().to(health));
        crate::modules::auth::routes(cfg);
    })
    .await?;

    Ok(())
}
