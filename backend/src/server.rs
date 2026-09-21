// TYPE: Functional
// ROLE: Servidor con logs veraces y salud en /.
// RESPONSIBILITY: Iniciar DB, listar rutas reales, servir.
// MAIN OPERATION: serve().

use std::error::Error as StdError;
use std::sync::OnceLock;
use std::time::Instant;

use actix_web::web;
use owo_colors::OwoColorize;
use serde::Serialize;

use crate::db;
use crate::utils::{config, logfmt, response, server};

static START: OnceLock<Instant> = OnceLock::new();

#[derive(Serialize)]
struct Health {
    status: &'static str,
    service: &'static str,
    version: &'static str,
    uptime_s: u64,
    db: DbHealth,
}
#[derive(Serialize)]
struct DbHealth {
    status: &'static str,
    latency_ms: Option<u64>,
    error: Option<String>,
}

pub async fn health() -> impl actix_web::Responder {
    let start = Instant::now();
    let db_status = match tokio::time::timeout(std::time::Duration::from_secs(2), db::query("SELECT 1", &[])).await {
        Ok(Ok(_)) => DbHealth { status: "ok", latency_ms: Some(start.elapsed().as_millis() as u64), error: None },
        Ok(Err(e)) => {
            let cat = if e.to_string().contains("timeout") { "timeout" } else { "error" };
            DbHealth { status: "error", latency_ms: None, error: Some(cat.to_string()) }
        }
        Err(_) => DbHealth { status: "error", latency_ms: None, error: Some("timeout".to_string()) },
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
        response::status(200).json(body)
    } else {
        response::status(503).json(body)
    };
    res.headers_mut().insert(
        actix_web::http::header::CACHE_CONTROL,
        actix_web::http::header::HeaderValue::from_static("no-store"),
    );
    res
}

pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    START.set(Instant::now()).ok();

    let cfg = config::get();
    let pg_cfg: tokio_postgres::Config = cfg.database_url.parse()?;

    // 1. DB primero, con reporte veraz
    match crate::db::init(cfg).await {
        Ok(()) => {
            println!("{}", logfmt::tag_ok("TOKIO-PG", &logfmt::mask_url(&pg_cfg)));
        }
        Err(e) => {
            let report = logfmt::ErrorReport::from_err(&e as &dyn StdError);
            // Primera línea: [TOKIO-PG] 'mensaje'
            let first = if report.causas.is_empty() { report.resumen.clone() } else { report.causas[0].clone() };
            // Redactar password si aparece en el mensaje
            let redacted = logfmt::redact(&first, &[pg_cfg.get_password().map(|p| String::from_utf8_lossy(p).to_string()).unwrap_or_default()]);
            println!("{}", logfmt::tag_err("TOKIO-PG", &redacted));
            // Detalles
            for (k, v) in &report.campos {
                println!("{}", logfmt::detalle("[TOKIO-PG] ".len() + 2, k, &logfmt::redact(v.as_str(), &[pg_cfg.get_password().map(|p| String::from_utf8_lossy(p).to_string()).unwrap_or_default()])));
            }
            for (i, c) in report.causas.iter().enumerate() {
                println!("{}", logfmt::detalle("[TOKIO-PG] ".len() + 2, "causa", &format!("{}  {}", i + 1, logfmt::redact(c.as_str(), &[pg_cfg.get_password().map(|p| String::from_utf8_lossy(p).to_string()).unwrap_or_default()]))));
            }
            if let Some(p) = report.pista {
                println!("{}", logfmt::detalle("[TOKIO-PG] ".len() + 2, "pista", &p));
            }
            if std::env::var("RUST_LOG").map(|v| v.contains("debug")).unwrap_or(false) {
                println!("{}", logfmt::detalle("[TOKIO-PG] ".len() + 2, "debug", &format!("{:#?}", e)));
            }
            return Err(Box::new(e));
        }
    }

    // 2. Rutas reales (registro único)
    let routes = crate::utils::routes::all_routes();
    let specs: Vec<logfmt::RouteSpec> = routes.iter().map(|(s, _)| s.clone()).collect();
    println!("\n{}", logfmt::table(&specs));

    // 3. Servidor al final, con URL clickeable solo cuando ya escucha
    let bind = cfg.bind_addr.clone();
    let origins = cfg.cors_origins.clone();
    let json_cfg = web::JsonConfig::default().error_handler(|err, _| crate::error::AppError::Validation(err.to_string()).into());

    // Usar logfmt para tag_ok/tag_err también para ACTIX
    let pg_url_ok = logfmt::mask_url(&pg_cfg);
    // No imprimir ACTIX aún, esperar a que el bind tenga éxito
    let res = server::run(&bind, origins, move |cfg| {
        cfg.app_data(json_cfg.clone());
        for (spec, route) in crate::utils::routes::all_routes() {
            cfg.route(spec.path, route);
        }
        cfg.route("/", web::get().to(health));
        cfg.route("/", web::head().to(health));
    })
    .await;

    match res {
        Ok(()) => {
            println!("{}", logfmt::tag_ok("ACTIX", &format!("http://{}/", bind)));
            Ok(())
        }
        Err(e) => {
            let report = logfmt::ErrorReport::from_err(&e);
            println!("{}", logfmt::tag_err("ACTIX", &format!("no se pudo escuchar en {}: {}", bind, report.resumen)));
            for (k, v) in report.campos {
                println!("{}", logfmt::detalle("[ACTIX] ".len() + 2, &k, &v));
            }
            for (i, c) in report.causas.iter().enumerate() {
                println!("{}", logfmt::detalle("[ACTIX] ".len() + 2, "causa", &format!("{}  {}", i + 1, c)));
            }
            if let Some(p) = report.pista {
                println!("{}", logfmt::detalle("[ACTIX] ".len() + 2, "pista", &p));
            }
            Err(Box::new(e))
        }
    }
}
