// TYPE: Functional
// ROLE: Servidor HTTP — arma la app y la sirve.
// RESPONSIBILITY: app() construye el Router (CORS + las 10 intenciones,
//                  testeable sin puerto); serve() lo pone a escuchar.
// MAIN OPERATION: app() y serve().

use axum::{Json, Router};
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};
use tracing::info;

use crate::config;
use crate::contracts::{
    categories::ListCategories, delete_posta::DeletePosta, login::Login, logout::Logout,
    read_postas::{FindPosta, ListPostas},
    register::Register, resolve_posta::ResolvePosta, verify_zone::VerifyZone,
    write_postas::CreatePosta,
};
use crate::db::POOL;
use crate::handlers::{
    categories, delete_posta, logout, read_postas, resolve_posta, verify_zone,
};
use crate::http::{Endpoint, Show, mount_auth_contract, mount_contract, mount_plain};

async fn health() -> Json<serde_json::Value> {
    let db_ok = sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&*POOL)
        .await
        .is_ok();
    Json(serde_json::json!({
        "status": if db_ok { "ok" } else { "degraded" },
        "db": db_ok
    }))
}

/// Arma la app completa sin escucharla (los tests la usan sin puerto).
pub fn app() -> Router {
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

    Router::new()
        .route("/health", axum::routing::get(health))
        .merge(mount_contract::<Login>())
        .merge(mount_contract::<Register>())
        .merge(mount_auth_contract::<CreatePosta>())
        .merge(mount_plain(Logout::METHOD, Logout::PATH, Show::Full, logout::handler))
        .merge(mount_plain(ListPostas::METHOD, ListPostas::PATH, Show::Hidden, read_postas::list))
        .merge(mount_plain(FindPosta::METHOD, FindPosta::PATH, Show::Full, read_postas::find))
        .merge(mount_plain(ResolvePosta::METHOD, ResolvePosta::PATH, Show::Full, resolve_posta::handler))
        .merge(mount_plain(DeletePosta::METHOD, DeletePosta::PATH, Show::Full, delete_posta::handler))
        .merge(mount_plain(ListCategories::METHOD, ListCategories::PATH, Show::Full, categories::handler))
        .merge(mount_plain(VerifyZone::METHOD, VerifyZone::PATH, Show::Full, verify_zone::handler))
        .layer(cors)
}

/// Pone a escuchar lo que arma app().
pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    let _ = &*POOL;
    info!("PostgreSQL connected");

    let bind_addr = config::optional("BIND_ADDR", "127.0.0.1:8080");
    let addr: SocketAddr = bind_addr.parse()?;
    let listener = tokio::net::TcpListener::bind(addr).await?;
    info!("API listening on {addr}");
    axum::serve(listener, app()).await?;

    Ok(())
}
