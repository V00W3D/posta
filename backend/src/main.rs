// TYPE: Functional
// ROLE: Punto de entrada del backend: levanta el pool y sirve Axum.
// RESPONSIBILITY: Cargar config, conectar DB y arrancar el servidor.
// MAIN OPERATION: main() — escucha en BIND_ADDR; falla si la DB no responde.

pub mod auth;
pub mod cartel;
mod categoria;
mod db;
mod env;
mod geo;
pub mod posta;

use axum::{Json, Router, routing::get};
use sqlx::PgPool;
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};
use tracing::info;

#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
}

async fn health(
    axum::extract::State(state): axum::extract::State<AppState>,
) -> Json<serde_json::Value> {
    let db_ok = sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&state.pool)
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

    let database_url = env::required("DATABASE_URL");
    let bind_addr = env::optional("BIND_ADDR", "127.0.0.1:8080");

    let pool = db::init_pool(&database_url).await?;
    info!("DB conectada");

    let state = AppState { pool };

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

    let app = Router::new()
        .route("/health", get(health))
        .merge(auth::router())
        .merge(cartel::router())
        .merge(categoria::router())
        .merge(geo::router())
        .merge(posta::router())
        .layer(cors)
        .with_state(state);

    let addr: SocketAddr = bind_addr.parse()?;
    let listener = tokio::net::TcpListener::bind(addr).await?;
    info!("API escuchando en {addr}");
    axum::serve(listener, app).await?;

    Ok(())
}
