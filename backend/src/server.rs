// TYPE: Functional
// ROLE: Servidor Actix ultra vago — logs con owo-colors y lista de endpoints.
// RESPONSIBILITY: Iniciar con logs bonitos y exponer rutas.
// MAIN OPERATION: serve().

use std::error::Error;

use actix_web::web;
use owo_colors::OwoColorize;
use serde::Serialize;

use crate::db;
use crate::utils::{config, response, server};

#[derive(Serialize)]
struct Health {
    status: &'static str,
    db: bool,
}

async fn health() -> impl actix_web::Responder {
    let ok = db::query("SELECT 1", &[]).await.is_ok();
    let body = Health { status: if ok { "ok" } else { "degraded" }, db: ok };
    if ok {
        response::status(200).json(body)
    } else {
        response::status(503).json(body)
    }
}

pub async fn serve() -> Result<(), Box<dyn std::error::Error>> {
    // Limpiar consola para cargo watch -c (si se ejecuta con `cargo watch -c -x run`, el -c ya limpia)
    print!("\x1B[2J\x1B[1;1H");

    let cfg = config::get();

    // Log con owo-colors: [ACTIX] y [TOKIO-PG] con colores originales de la librería
    let url = format!("http://{}/", cfg.bind_addr);
    println!("{} {}", "[ACTIX]".bright_cyan().bold(), url.cyan().underline());
    // PostgreSQL URI con password oculto para no filtrar secreto
    let pg_uri_masked = {
        let mut s = cfg.database_url.clone();
        if let Some(at) = s.find('@') {
            if let Some(colon) = s[..at].rfind(':') {
                s.replace_range(colon + 1..at, "****");
            }
        }
        s
    };
    println!("{} {}", "[TOKIO-PG]".bright_magenta().bold(), pg_uri_masked.yellow());

    // Iniciar DB con manejo de error explícito y completo
    if let Err(e) = crate::db::init(cfg).await {
        eprintln!("{}", format!("[ERROR] DB init falló: {}", e).red().bold());
        eprintln!("{}", format!("  causa: {:?}", e).red());
        // Mostrar cadena completa de causas
        let mut cur: Option<&dyn std::error::Error> = e.source();
        while let Some(c) = cur {
            eprintln!("{}", format!("  <- {}", c).red());
            cur = c.source();
        }
        return Err(Box::new(e));
    }
    println!("{}", "[DB] conectado".green().bold());

    let bind = cfg.bind_addr.clone();
    let origins = cfg.cors_origins.clone();

    // Lista de endpoints con colores por método, descripción en un solo color
    let endpoints: Vec<(&str, &str, &str)> = vec![
        ("GET", "/health", "Health check — verifica DB"),
        ("POST", "/register", "Registro de usuario (público)"),
        ("POST", "/login", "Login con sesión (público)"),
        ("POST", "/logout", "Logout con revocación (sesión)"),
        ("GET", "/postas", "Listar cartelera activa (público)"),
        ("POST", "/postas", "Crear posta con zona verificada (sesión)"),
        ("GET", "/postas/{id}", "Ver detalle de posta (público)"),
        ("PATCH", "/postas/{id}/resolver", "Resolver posta propia o por reclamo (sesión)"),
        ("DELETE", "/postas/{id}", "Baja lógica de posta propia (sesión)"),
        ("GET", "/categorias", "Catálogo único de categorías (público)"),
        ("GET", "/zona/verificar", "Verificar punto en zona publicada (público)"),
    ];

    println!("\n{}", format!("Endpoints disponibles ({}):", endpoints.len()).bright_white().bold());
    for (i, (method, path, desc)) in endpoints.iter().enumerate() {
        let method_colored: String = match *method {
            "GET" => format!("{}", method.green().bold()),
            "POST" => format!("{}", method.blue().bold()),
            "PATCH" => format!("{}", method.yellow().bold()),
            "DELETE" => format!("{}", method.red().bold()),
            _ => format!("{}", method.white().bold()),
        };
        let desc_colored = desc.cyan();
        println!("  {}. {} '{}' {}", (i + 1).to_string().dimmed(), method_colored, path.yellow(), desc_colored);
    }
    println!();

    let json_cfg = web::JsonConfig::default().error_handler(|err, _| {
        crate::error::AppError::Validation(err.to_string()).into()
    });

    server::run(&bind, origins, move |cfg| {
        cfg.app_data(json_cfg.clone());
        cfg.route("/health", web::get().to(health));
        // TODO: migrar resto de endpoints a modules/auth y modules/postas
    })
    .await?;

    Ok(())
}
