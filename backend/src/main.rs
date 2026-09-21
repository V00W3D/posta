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
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()),
        )
        .init();

    server::serve().await
}
