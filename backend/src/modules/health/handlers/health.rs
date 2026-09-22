// TYPE: Functional
// ROLE: Handler de salud — responde el estado sin ceremonia.
// RESPONSIBILITY: Chequear la DB con timeout de 2s y armar el JSON plano.
// MAIN OPERATION: handle().

use std::sync::OnceLock;
use std::time::Instant;

use crate::modules::health::contracts::health::{DbHealth, Health};
use crate::utils::db;
use crate::utils::res;

static START: OnceLock<Instant> = OnceLock::new();

pub fn mark_start() {
    START.set(Instant::now()).ok();
}

pub async fn handle() -> impl actix_web::Responder {
    let start = Instant::now();
    let db_status = match tokio::time::timeout(
        std::time::Duration::from_secs(2),
        db::query("SELECT 1", &[]),
    )
    .await
    {
        Ok(Ok(_)) => DbHealth {
            status: "ok",
            latency_ms: Some(start.elapsed().as_millis() as u64),
            error: None,
        },
        Ok(Err(e)) => {
            let cat = if e.to_string().contains("timeout") {
                "timeout"
            } else {
                "error"
            };
            DbHealth {
                status: "error",
                latency_ms: None,
                error: Some(cat.to_string()),
            }
        }
        Err(_) => DbHealth {
            status: "error",
            latency_ms: None,
            error: Some("timeout".to_string()),
        },
    };
    let ok = db_status.status == "ok";
    let uptime = START.get().map(|s| s.elapsed().as_secs()).unwrap_or(0);
    let body = Health {
        status: if ok { "ok" } else { "degraded" },
        service: "posta-backend",
        version: env!("CARGO_PKG_VERSION"),
        uptime_s: uptime,
        db: db_status,
    };
    let mut res = if ok {
        res::status(200).json(body)
    } else {
        res::status(503).json(body)
    };
    res.headers_mut().insert(
        actix_web::http::header::CACHE_CONTROL,
        actix_web::http::header::HeaderValue::from_static("no-store"),
    );
    res
}
