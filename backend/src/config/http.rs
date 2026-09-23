// TYPE: Functional
// ROLE: Arranque nativo actix+rutas que consume utils/*.
// RESPONSIBILITY: Iniciar pgsql, listar rutas reales, servir. Sin ceremonia.
// MAIN OPERATION: serve().

use std::error::Error as StdError;

use actix_web::web;

use super::pgsql::DbInitError;
use crate::modules::health::mark_start;
use crate::utils::error::AppError;
use crate::utils::{config, logfmt, routes, server};

/// Arranca el backend en orden: base primero, tabla de rutas, y la URL solo
/// cuando el socket ya escucha. Si la base o el puerto fallan, imprime el
/// reporte y sale con código 1 sin doble mensaje de error.
///
/// # Errors
///
/// Devuelve el error de arranque (`DbInitError`, URL malformada o bind
/// ocupado) ya reportado por pantalla.
pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    mark_start();

    let cfg = config::get();
    let pg_cfg: tokio_postgres::Config = cfg.database_url.parse()?;

    // 1. DB primero, con reporte veraz
    match super::pgsql::init(cfg).await {
        Ok(()) => {
            println!("{}", logfmt::tag_ok("TOKIO-PG", &logfmt::mask_url(&pg_cfg)));
        }
        Err(e) => {
            report_db_error(&e, &pg_cfg);
            return Err(Box::new(e));
        }
    }

    // 2. Rutas reales (registro único); HEAD no se lista, es alias de GET /
    let specs: Vec<logfmt::RouteSpec> = routes::all_routes()
        .iter()
        .filter(|(s, _)| s.method != "HEAD")
        .map(|(s, _)| s.clone())
        .collect();
    println!("\n{}", logfmt::table(&specs));

    // 3. Spec OpenAPI desde el mismo registro (pura, sin base ni red)
    let spec = routes::openapi();
    let spec_json = serde_json::to_string(&spec)?;
    let docs_html = utoipa_scalar::Scalar::new(spec).title("Posta — API").to_html();

    // 4. URLs clickeables antes de bloquear en run(); si el bind falla, el
    // reporte de abajo lo dice enseguida.
    let bind = cfg.bind_addr.clone();
    let origins = cfg.cors_origins.clone();
    let json_cfg = web::JsonConfig::default()
        .error_handler(|err, _| AppError::Validation(err.to_string()).into());
    println!("{}", logfmt::tag_ok("ACTIX", &format!("http://{}/", bind)));
    println!("{}", logfmt::tag_ok("DOCS", &format!("http://{}/docs", bind)));

    let res = server::run(&bind, origins, move |cfg| {
        cfg.app_data(json_cfg.clone());
        routes::mount(cfg, routes::all_routes());
        routes::mount_docs(cfg, spec_json.clone(), docs_html.clone());
    })
    .await;

    match res {
        Ok(()) => Ok(()),
        Err(e) => {
            let report = logfmt::ErrorReport::from_err(&e);
            println!(
                "{}",
                logfmt::tag_err(
                    "ACTIX",
                    &format!("no se pudo escuchar en {}: {}", bind, report.resumen)
                )
            );
            for (k, v) in report.campos {
                println!("{}", logfmt::detalle("[ACTIX] ".len() + 2, &k, &v));
            }
            for (i, c) in report.causas.iter().enumerate() {
                println!(
                    "{}",
                    logfmt::detalle("[ACTIX] ".len() + 2, "causa", &format!("{}  {}", i + 1, c))
                );
            }
            if let Some(p) = report.pista {
                println!("{}", logfmt::detalle("[ACTIX] ".len() + 2, "pista", &p));
            }
            Err(Box::new(e))
        }
    }
}

fn report_db_error(e: &DbInitError, pg_cfg: &tokio_postgres::Config) {
    let secrets = [pg_cfg
        .get_password()
        .map(|p| String::from_utf8_lossy(p).to_string())
        .unwrap_or_default()];
    let report = logfmt::ErrorReport::from_err(e as &dyn StdError);
    let first = if report.causas.is_empty() {
        report.resumen.clone()
    } else {
        report.causas[0].clone()
    };
    println!(
        "{}",
        logfmt::tag_err("TOKIO-PG", &logfmt::redact(&first, &secrets))
    );
    for (k, v) in &report.campos {
        println!(
            "{}",
            logfmt::detalle("[TOKIO-PG] ".len() + 2, k, &logfmt::redact(v, &secrets))
        );
    }
    for (i, c) in report.causas.iter().enumerate() {
        println!(
            "{}",
            logfmt::detalle(
                "[TOKIO-PG] ".len() + 2,
                "causa",
                &format!("{}  {}", i + 1, logfmt::redact(c, &secrets))
            )
        );
    }
    if let Some(p) = report.pista {
        println!("{}", logfmt::detalle("[TOKIO-PG] ".len() + 2, "pista", &p));
    }
    if std::env::var("RUST_LOG")
        .map(|v| v.contains("debug"))
        .unwrap_or(false)
    {
        println!(
            "{}",
            logfmt::detalle("[TOKIO-PG] ".len() + 2, "debug", &format!("{:#?}", e))
        );
    }
}
