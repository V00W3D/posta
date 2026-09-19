// TYPE: Functional
// ROLE: Servidor HTTP — arma la app y la sirve.
// RESPONSIBILITY: app() construye el Router (CORS + las 10 intenciones,
//                  testeable sin puerto); serve() conecta la DB y escucha.
// MAIN OPERATION: app() y serve().

use axum::{Json, Router, http::StatusCode};
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};
use tracing::info;

use crate::config::Config;
use crate::contracts::{
    categories::ListCategories, delete_posta::DeletePosta, login::Login, logout::Logout,
    read_postas::{FindPosta, ListPostas},
    register::Register, resolve_posta::ResolvePosta, verify_zone::VerifyZone,
    write_postas::CreatePosta,
};
use crate::db::{self, pool};
use crate::handlers::{
    categories, delete_posta, logout, read_postas, resolve_posta, verify_zone,
};
use crate::http::{Endpoint, Show, mount_auth_contract, mount_contract, mount_plain};

async fn health() -> (StatusCode, Json<serde_json::Value>) {
    let db_ok = sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(pool())
        .await
        .is_ok();
    let code = if db_ok { StatusCode::OK } else { StatusCode::SERVICE_UNAVAILABLE };
    (
        code,
        Json(serde_json::json!({
            "status": if db_ok { "ok" } else { "degraded" },
            "db": db_ok
        })),
    )
}

/// Arma la app completa sin escucharla (los tests la usan sin puerto).
pub fn app(config: &Config) -> Router {
    let origins: Vec<axum::http::HeaderValue> = config
        .cors_origins
        .iter()
        .filter_map(|o| o.parse().ok())
        .collect();
    let cors = CorsLayer::new()
        .allow_origin(origins)
        .allow_methods(Any)
        .allow_headers([
            axum::http::header::CONTENT_TYPE,
            axum::http::header::AUTHORIZATION,
            // Header del auth temporal en dev (X-Dev-User solo vale con CARGO_MODE=dev).
            axum::http::HeaderName::from_static("x-dev-user"),
        ]);

    Router::new()
        .route("/health", axum::routing::get(health))
        .merge(mount_contract::<Login>())
        .merge(mount_contract::<Register>())
        .merge(mount_auth_contract::<CreatePosta>())
        .merge(mount_plain(Logout::METHOD, Logout::PATH, Show::Full, logout::handler))
        .merge(mount_plain(ListPostas::METHOD, ListPostas::PATH, Show::Hidden, read_postas::listar))
        .merge(mount_plain(FindPosta::METHOD, FindPosta::PATH, Show::Full, read_postas::buscar))
        .merge(mount_plain(ResolvePosta::METHOD, ResolvePosta::PATH, Show::Full, resolve_posta::handler))
        .merge(mount_plain(DeletePosta::METHOD, DeletePosta::PATH, Show::Full, delete_posta::handler))
        .merge(mount_plain(ListCategories::METHOD, ListCategories::PATH, Show::Full, categories::handler))
        .merge(mount_plain(VerifyZone::METHOD, VerifyZone::PATH, Show::Full, verify_zone::handler))
        .layer(cors)
}

/// Carga config, conecta la DB y pone a escuchar lo que arma app().
pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let config = Config::load();
    db::init(&config).await?;
    info!("PostgreSQL connected");

    let addr: SocketAddr = config.bind_addr.parse()?;
    let listener = tokio::net::TcpListener::bind(addr).await?;
    info!("API listening on {addr}");
    axum::serve(listener, app(&config)).await?;

    Ok(())
}
