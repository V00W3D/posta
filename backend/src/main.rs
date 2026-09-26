use posta_backend::config;

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    // Filtro por defecto: info,actix_server=warn,actix_http=warn,tokio_postgres=warn (P5)
    let filter = std::env::var("RUST_LOG").unwrap_or_else(|_| {
        "info,actix_server=warn,actix_http=warn,tokio_postgres=warn".to_string()
    });
    // Logs estructurados (logging-3): JSON en producción para filtrar y
    // correlacionar por request_id; legible en dev (`CARGO_MODE=dev`).
    // El nivel se ajusta sin redeploy vía `RUST_LOG` (logging-23).
    let json = std::env::var("CARGO_MODE").map(|v| v != "dev").unwrap_or(true);
    if json {
        tracing_subscriber::fmt()
            .json()
            .with_env_filter(tracing_subscriber::EnvFilter::new(filter))
            .with_target(false)
            .init();
    } else {
        tracing_subscriber::fmt()
            .with_env_filter(tracing_subscriber::EnvFilter::new(filter))
            .with_target(false)
            .init();
    }

    if let Err(_e) = config::http::serve().await {
        // Ya se logueó con [TOKIO-PG] o [ACTIX] con causa completa, no repetir "Error: ..."
        std::process::exit(1);
    }
}
