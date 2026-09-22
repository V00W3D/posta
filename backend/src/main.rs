// TYPE: Functional
// ROLE: Punto de entrada del backend.
// RESPONSIBILITY: Declarar módulos, cargar .env, logging y delegar en server::serve().

pub mod config;
pub mod contracts;
pub mod crypto;
pub mod db;
pub mod error;
pub mod handlers;
pub mod http;
pub mod modules;
pub mod repositories;
pub mod server;
pub mod utils;

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    // Filtro por defecto: info,actix_server=warn,actix_http=warn,tokio_postgres=warn (P5)
    let filter = std::env::var("RUST_LOG").unwrap_or_else(|_| "info,actix_server=warn,actix_http=warn,tokio_postgres=warn".to_string());
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::new(filter))
        .with_target(false)
        .init();

    if let Err(_e) = server::serve().await {
        // Ya se logueó con [TOKIO-PG] o [ACTIX] con causa completa, no repetir "Error: ..."
        std::process::exit(1);
    }
}
