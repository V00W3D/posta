// TYPE: Configuration/Infrastructure
// ROLE: Configuración del servidor HTTP (Axum).
// RESPONSIBILITY: Montar middlewares, CORS, router principal y poner en marcha el servidor HTTP.
// MAIN OPERATION: serve() — inicia el listener TCP y sirve Axum.

use axum::Json;
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};
use tracing::info;

use crate::auth;
use crate::category;
use crate::geo;
use crate::post;
use crate::report;

async fn health() -> Json<serde_json::Value> {
    let db_ok = sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&*crate::config::pgsql::POOL)
        .await
        .is_ok();
    Json(serde_json::json!({
        "status": if db_ok { "ok" } else { "degraded" },
        "db": db_ok
    }))
}

/// Inicia el servidor HTTP Axum con sus rutas y middlewares.
pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let _ = &*crate::config::pgsql::POOL;
    info!("PostgreSQL connected");

    let bind_addr = crate::utils::env::optional("BIND_ADDR", "127.0.0.1:8080");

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
        auth::routes(),
        report::routes(),
        category::routes(),
        geo::routes(),
        post::routes(),
    )
    .layer(cors);

    let addr: SocketAddr = bind_addr.parse()?;
    let listener = tokio::net::TcpListener::bind(addr).await?;
    info!("API listening on {addr}");
    axum::serve(listener, app).await?;

    Ok(())
}
