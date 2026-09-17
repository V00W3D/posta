// TYPE: Functional
// ROLE: Punto de entrada del backend: levanta el pool y sirve Axum.
// RESPONSIBILITY: Cargar config, conectar DB y arrancar el servidor.
// MAIN OPERATION: main() — escucha en BIND_ADDR; falla si la DB no responde.

#[macro_use]
pub mod utils;

pub mod auth;
pub mod cartel;
mod categoria;
mod geo;
pub mod posta;

use axum::Json;
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};
use tracing::info;

async fn health() -> Json<serde_json::Value> {
    let db_ok = sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&*utils::db::POOL)
        .await
        .is_ok();
    Json(serde_json::json!({ "status": if db_ok { "ok" } else { "degraded" }, "db": db_ok }))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()),
        )
        .init();

    let _ = &*utils::db::POOL;
    info!("DB conectada");

    let bind_addr = utils::env::optional("BIND_ADDR", "127.0.0.1:8080");

    let cors = CorsLayer::new()
        .allow_origin([
            "http://localhost:1420".parse().unwrap(),
            "http://127.0.0.1:1420".parse().unwrap(),
        ])
        .allow_methods(Any)
        .allow_headers([
            axum::http::header::CONTENT_TYPE,
            axum::http::header::AUTHORIZATION,
        ]);

    let app = r!(
        ("GET", "/health", health),
        auth::rutas(),
        cartel::rutas(),
        categoria::rutas(),
        geo::rutas(),
        posta::rutas(),
    )
    .layer(cors);

    let addr: SocketAddr = bind_addr.parse()?;
    let listener = tokio::net::TcpListener::bind(addr).await?;
    info!("API escuchando en {addr}");
    axum::serve(listener, app).await?;

    Ok(())
}
