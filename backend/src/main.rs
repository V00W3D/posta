// TYPE: Orchestrator
// ROLE: Punto de entrada del backend.
// RESPONSIBILITY: Inicializar variables de entorno, logging y orquestar el arranque de la aplicación.
// MAIN OPERATION: main() — carga .env, configura tracing y delega en config::http::serve().

#[macro_use]
pub mod utils;
pub mod config;

pub mod auth;
pub mod category;
pub mod geo;
pub mod post;
pub mod report;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()),
        )
        .init();

    config::http::serve().await
}
