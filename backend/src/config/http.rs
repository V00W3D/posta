use std::error::Error as StdError;

use actix_web::web;

use super::pgsql::DbInitError;
use crate::modules::health::mark_start;
use crate::utils::error::AppError;
use crate::utils::{config, diag, logfmt, openapi, routes, server};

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
    // Banner de modo: en dev grita DEV para que nadie lo confunda con prod.
    // `X-Dev-User` (si algún día existe) solo vale con este modo explícito.
    if cfg.is_dev {
        println!("!!! MODO DEV (CARGO_MODE=dev): jamás exponer este proceso !!!");
    }
    // Chequeos de arranque: CORS abierto y cookie sin Secure en bind remoto
    // se advierten fuerte; en prod hay que cerrarlos antes de servir.
    if cfg.cors_abierto() {
        println!(
            "{}",
            logfmt::tag_err("CORS", "CORS_ORIGINS permite todo (*): solo aceptable en dev")
        );
    }
    if !cfg.cookie_secure && cfg.bind_no_local() {
        println!(
            "{}",
            logfmt::tag_err(
                "COOKIE",
                "COOKIE_SECURE=0 con BIND no-local: la cookie de refresh viajaría sin Secure",
            )
        );
    }
    let pg_cfg: tokio_postgres::Config = super::pgsql::parse_database_url(&cfg.database_url)?;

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

    // 1b. Migraciones versionadas: pendientes en orden, una transacción por
    // archivo. Si algo falla, se aborta el arranque con mensaje claro.
    match crate::utils::migraciones::migrar(super::pgsql::pool()).await {
        Ok(hechas) => {
            for v in hechas {
                println!("{}", logfmt::tag_ok("MIGRAR", &format!("aplicada {v:04}")));
            }
        }
        Err(e) => {
            report("MIGRAR", &e, &[]);
            return Err(Box::new(e));
        }
    }
    // 1c. Seed idempotente solo si POSTA_SEED=1 (dev local o base nueva).
    if let Err(e) = crate::utils::migraciones::sembrar_si_pide(super::pgsql::pool()).await {
        report("SEED", &e, &[]);
        return Err(Box::new(e));
    }

    // 2. Rutas reales una sola vez: banner, openapi y mount comparten el Vec.
    let entries = routes::all_routes();
    let specs: Vec<routes::RouteSpec> = entries
        .iter()
        .filter(|(s, _)| s.method != routes::Method::Head)
        .map(|(s, _)| s.clone())
        .collect();
    println!("\n{}", logfmt::table(&specs));

    // 3. Spec OpenAPI desde el mismo registro (pura, sin base ni red)
    let spec = openapi::openapi_desde(&specs);
    let spec_json = serde_json::to_string(&spec)?;
    let docs_html = utoipa_scalar::Scalar::new(spec)
        .title("Posta — API")
        .to_html();

    // 4. URLs clickeables antes de bloquear en run(); si el bind falla, el
    // reporte de abajo lo dice enseguida.
    let bind = cfg.bind_addr.clone();
    let origins = cfg.cors_origins.clone();
    let json_cfg = web::JsonConfig::default()
        .error_handler(|err, _| AppError::Validation(err.to_string()).into());
    println!("{}", logfmt::tag_ok("ACTIX", &format!("http://{}/", bind)));
    println!(
        "{}",
        logfmt::tag_ok("DOCS", &format!("http://{}/docs", bind))
    );

    let res = server::run(&bind, origins, move |cfg| {
        cfg.app_data(json_cfg.clone());
        // Tope del WAV de voz (10 MB + 1 para que el service devuelva el 413
        // con sobre propio en vez del corte seco de actix).
        cfg.app_data(web::PayloadConfig::new(10 * 1024 * 1024 + 1));
        // `Entry` (actix `Route`) no es `Clone`: el mount necesita su propio
        // registro fresco por worker; el Vec de arriba alimenta banner/openapi.
        routes::mount(cfg, routes::all_routes());
        openapi::mount_docs(cfg, spec_json.clone(), docs_html.clone());
    })
    .await;

    match res {
        Ok(()) => Ok(()),
        Err(e) => {
            report("ACTIX", &e, &[]);
            Err(Box::new(e))
        }
    }
}

/// Imprime un `ErrorReport` con redactado de secretos: tag, campos, causas y pista.
fn report<E: StdError + 'static>(tag: &str, e: &E, secrets: &[String]) {
    let r = diag::ErrorReport::from_err(e);
    let first = if r.causas.is_empty() {
        r.resumen.clone()
    } else {
        r.causas[0].clone()
    };
    let pad = format!("[{tag}] ").len() + 2;
    println!("{}", logfmt::tag_err(tag, &logfmt::redact(&first, secrets)));
    for (k, v) in &r.campos {
        println!("{}", logfmt::detalle(pad, k, &logfmt::redact(v, secrets)));
    }
    for (i, c) in r.causas.iter().enumerate() {
        println!(
            "{}",
            logfmt::detalle(
                pad,
                "causa",
                &format!("{}  {}", i + 1, logfmt::redact(c, secrets))
            )
        );
    }
    if let Some(p) = r.pista {
        println!("{}", logfmt::detalle(pad, "pista", &p));
    }
}

fn report_db_error(e: &DbInitError, pg_cfg: &tokio_postgres::Config) {
    let secrets = [pg_cfg
        .get_password()
        .map(|p| String::from_utf8_lossy(p).to_string())
        .unwrap_or_default()];
    report("TOKIO-PG", e, &secrets);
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
