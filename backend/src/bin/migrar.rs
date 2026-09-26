// Comando manual de migraciones: `cargo run --bin migrar` (aplica pendientes),
// `cargo run --bin migrar -- down N` (revierte las últimas N) o `status`.
// El arranque normal migra solo hacia adelante vía `serve()`; el `down`
// destructivo es siempre explícito por acá.

use std::process::ExitCode;

use posta_backend::config::pgsql;
use posta_backend::utils::{config, migraciones};

#[tokio::main]
async fn main() -> ExitCode {
    dotenvy::dotenv().ok();
    let args: Vec<String> = std::env::args().skip(1).collect();
    let cmd = args.first().map(String::as_str).unwrap_or("up");

    let cfg = config::get();
    if let Err(e) = pgsql::init(cfg).await {
        eprintln!("[MIGRAR] no hay base: {e}");
        return ExitCode::from(1);
    }
    let pool = pgsql::pool();
    match cmd {
        "up" => match migraciones::migrar(pool).await {
            Ok(hechas) if hechas.is_empty() => {
                println!("[MIGRAR] al día, nada pendiente");
                match migraciones::sembrar_si_pide(pool).await {
                    Ok(true) => println!("[MIGRAR] seed aplicado (POSTA_SEED=1)"),
                    Ok(false) => {}
                    Err(e) => {
                        eprintln!("[MIGRAR] seed falló: {e}");
                        return ExitCode::from(1);
                    }
                }
                ExitCode::SUCCESS
            }
            Ok(hechas) => {
                println!("[MIGRAR] aplicadas: {hechas:?}");
                match migraciones::sembrar_si_pide(pool).await {
                    Ok(true) => println!("[MIGRAR] seed aplicado (POSTA_SEED=1)"),
                    Ok(false) => {}
                    Err(e) => {
                        eprintln!("[MIGRAR] seed falló: {e}");
                        return ExitCode::from(1);
                    }
                }
                ExitCode::SUCCESS
            }
            Err(e) => {
                eprintln!("[MIGRAR] {e}");
                ExitCode::from(1)
            }
        },
        "down" => {
            let n: usize = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(0);
            if n == 0 {
                eprintln!("uso: migrar -- down N  (N >= 1)");
                return ExitCode::from(2);
            }
            match migraciones::revertir(pool, n).await {
                Ok(r) if r.is_empty() => {
                    println!("[MIGRAR] nada aplicado, nada que revertir");
                    ExitCode::SUCCESS
                }
                Ok(r) => {
                    println!("[MIGRAR] revertidas: {r:?}");
                    ExitCode::SUCCESS
                }
                Err(e) => {
                    eprintln!("[MIGRAR] {e}");
                    ExitCode::from(1)
                }
            }
        }
        "status" => match migraciones::pendientes(pool).await {
            Ok(p) if p.is_empty() => {
                println!("[MIGRAR] al día, nada pendiente");
                ExitCode::SUCCESS
            }
            Ok(p) => {
                println!("[MIGRAR] pendientes: {p:?}");
                ExitCode::SUCCESS
            }
            Err(e) => {
                eprintln!("[MIGRAR] {e}");
                ExitCode::from(1)
            }
        },
        otro => {
            eprintln!("uso: migrar [up | down N | status]  (vino: {otro})");
            ExitCode::from(2)
        }
    }
}
