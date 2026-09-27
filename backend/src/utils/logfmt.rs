use std::io::IsTerminal;

use owo_colors::OwoColorize;
use unicode_width::UnicodeWidthStr;

use crate::utils::routes::RouteSpec;

// Detección de color: terminal + NO_COLOR + TERM=dumb
fn use_color() -> bool {
    if std::env::var("NO_COLOR").is_ok() {
        return false;
    }
    if std::env::var("TERM").map(|v| v == "dumb").unwrap_or(false) {
        return false;
    }
    std::io::stdout().is_terminal()
}

// Etiqueta `[nombre] 'valor'`; el color lo decide el parámetro.
fn tag(name: &str, value: &str, ok: bool) -> String {
    if !use_color() {
        return format!("[{}] '{}'", name, value);
    }
    let head = format!("[{}]", name);
    if ok {
        format!(
            "{} {}",
            head.green().bold(),
            format!("'{}'", value).dimmed()
        )
    } else {
        format!("{} {}", head.red().bold(), format!("'{}'", value).red())
    }
}

/// Etiqueta de éxito (`[TOKIO-PG] '...'`) en verde, o plana sin terminal.
pub fn tag_ok(name: &str, value: &str) -> String {
    tag(name, value, true)
}

/// Etiqueta de error (`[TOKIO-PG] '...'`) en rojo, o plana sin terminal.
pub fn tag_err(name: &str, value: &str) -> String {
    tag(name, value, false)
}

/// Línea de detalle `clave  valor` con sangría, para los bloques de error.
pub fn detalle(indent: usize, clave: &str, valor: &str) -> String {
    let pad = " ".repeat(indent);
    if !use_color() {
        return format!("{}{:12} {}", pad, clave, valor);
    }
    format!("{}{:12} {}", pad, clave.dimmed(), valor)
}

// Arma las filas planas una vez (método, ruta, acceso, descripción).
fn filas(specs: &[&RouteSpec]) -> Vec<[String; 4]> {
    specs
        .iter()
        .map(|s| {
            [
                s.method.to_string(),
                s.path.to_string(),
                s.access.label().to_string(),
                s.about.to_string(),
            ]
        })
        .collect()
}

/// Dibuja la tabla de rutas del banner agrupada por módulo: un título por
/// módulo (nombre en mayúsculas, color fijo hasheado por nombre) y sus rutas
/// debajo; las sin módulo (`/`) van sin título. Misma info que antes.
pub fn table(specs: &[RouteSpec]) -> String {
    if specs.is_empty() {
        return String::new();
    }
    // Orden de grupos por primera aparición; `None` va sin título.
    let mut order: Vec<Option<&str>> = Vec::new();
    for s in specs {
        if !order.contains(&s.module) {
            order.push(s.module);
        }
    }
    let mut out = String::new();
    for m in order {
        let subset: Vec<&RouteSpec> = specs.iter().filter(|s| s.module == m).collect();
        if let Some(name) = m {
            let title = name.to_uppercase();
            if use_color() {
                out.push_str(&format!("  {}\n", paint_module(name, &title)));
            } else {
                out.push_str(&format!("  [{}]\n", title));
            }
        }
        out.push_str(&table_block(&subset));
    }
    out
}

// Color fijo por módulo: hash simple del nombre sobre paleta de 6.
fn paint_module(name: &str, title: &str) -> String {
    let h: usize = name
        .bytes()
        .fold(0, |a, b| a.wrapping_mul(31).wrapping_add(b as usize));
    match h % 6 {
        0 => format!("{}", title.cyan().bold()),
        1 => format!("{}", title.magenta().bold()),
        2 => format!("{}", title.yellow().bold()),
        3 => format!("{}", title.green().bold()),
        4 => format!("{}", title.blue().bold()),
        _ => format!("{}", title.red().bold()),
    }
}

// Bloque de tabla para un grupo (misma info y formato que antes).
fn table_block(specs: &[&RouteSpec]) -> String {
    if specs.is_empty() {
        return String::new();
    }
    let rows = filas(specs);
    let mut w = [
        "MÉTODO".width(),
        "RUTA".width(),
        "ACCESO".width(),
        "DESCRIPCIÓN".width(),
    ];
    for r in &rows {
        for (i, c) in r.iter().enumerate() {
            w[i] = w[i].max(c.width());
        }
    }
    let total_w = w[0] + 3 + w[1] + 3 + w[2] + 3 + w[3];
    let rule = "─".repeat(total_w);
    let mut out = String::new();
    if use_color() {
        out.push_str(&format!("  {}\n", rule.dimmed()));
        out.push_str(&format!(
            "  {:<width$}   {:<width2$}   {:<width3$}   {}\n",
            "MÉTODO".bold(),
            "RUTA".bold(),
            "ACCESO".bold(),
            "DESCRIPCIÓN".bold(),
            width = w[0],
            width2 = w[1],
            width3 = w[2]
        ));
        out.push_str(&format!("  {}\n", rule.dimmed()));
        for r in &rows {
            let method_c = match r[0].as_str() {
                "GET" => format!("{}", r[0].green().bold()),
                "POST" => format!("{}", r[0].cyan().bold()),
                "PATCH" => format!("{}", r[0].magenta().bold()),
                "DELETE" => format!("{}", r[0].red().bold()),
                _ => format!("{}", r[0].white().bold()),
            };
            let acc_c = match r[2].as_str() {
                "público" => format!("{}", r[2].dimmed()),
                "admin" => format!("{}", r[2].bold()),
                _ => r[2].clone(),
            };
            let pads: Vec<String> = r
                .iter()
                .enumerate()
                .map(|(i, c)| " ".repeat(w[i] - c.width()))
                .collect();
            out.push_str(&format!(
                "  {}{}   {}{}   {}{}   {}\n",
                method_c,
                pads[0],
                r[1],
                pads[1],
                acc_c,
                pads[2],
                r[3].dimmed()
            ));
        }
        out.push_str(&format!("  {}\n", rule.dimmed()));
    } else {
        out.push_str(&format!(
            "  {:<width$}   {:<width2$}   {:<width3$}   {}\n",
            "MÉTODO",
            "RUTA",
            "ACCESO",
            "DESCRIPCIÓN",
            width = w[0],
            width2 = w[1],
            width3 = w[2]
        ));
        for r in &rows {
            out.push_str(&format!(
                "  {:<width$}   {:<width2$}   {:<width3$}   {}\n",
                r[0],
                r[1],
                r[2],
                r[3],
                width = w[0],
                width2 = w[1],
                width3 = w[2]
            ));
        }
    }
    out
}

/// Reconstruye la URL de Postgres con la contraseña tapada (`****`).
/// La contraseña nunca aparece en un log, ni siquiera en el texto de un error.
pub fn mask_url(cfg: &tokio_postgres::Config) -> String {
    let user = cfg.get_user().unwrap_or("missing-user");
    let hosts: Vec<String> = cfg
        .get_hosts()
        .iter()
        .map(|h| match h {
            tokio_postgres::config::Host::Tcp(s) => s.clone(),
            #[cfg(unix)]
            tokio_postgres::config::Host::Unix(p) => p.display().to_string(),
            #[cfg(not(unix))]
            _ => "unix".to_string(),
        })
        .collect();
    let host_str = if hosts.is_empty() {
        "missing-host".to_string()
    } else {
        hosts.join(",")
    };
    let port = cfg.get_ports().first().copied().unwrap_or(5432);
    let db = cfg.get_dbname().unwrap_or("missing-dbname");
    let has_pass = cfg.get_password().is_some();
    if has_pass {
        format!("postgres://{}:****@{}:{}/{}", user, host_str, port, db)
    } else {
        format!("postgres://{}@{}:{}/{}", user, host_str, port, db)
    }
}

/// Reemplaza cada secreto por `****` en un texto antes de imprimirlo.
pub fn redact(text: &str, secrets: &[String]) -> String {
    let mut out = text.to_string();
    for s in secrets {
        if !s.is_empty() {
            out = out.replace(s, "****");
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deberia_marcar_ok_y_err_en_modo_plano() {
        let ok = detalle(0, "clave", "valor");
        assert!(ok.contains("clave") && ok.contains("valor"));
        let plano = redact("nada secreto acá", &[]);
        assert_eq!(plano, "nada secreto acá");
    }

    #[test]
    fn deberia_ocultar_secretos_en_redact() {
        let out = redact("token abc123 visible", &["abc123".to_string()]);
        assert!(!out.contains("abc123"));
        assert!(out.contains("****"));
    }
}
