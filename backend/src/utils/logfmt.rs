use std::error::Error as StdError;
use std::io::IsTerminal;

use owo_colors::OwoColorize;
use tokio_postgres::error::DbError;
use unicode_width::UnicodeWidthStr;

use crate::utils::diag;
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
        format!("{} {}", head.green().bold(), format!("'{}'", value).dimmed())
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
fn filas(specs: &[RouteSpec]) -> Vec<[String; 4]> {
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

/// Dibuja la tabla de rutas del banner con anchos medidos sobre texto plano
/// (los códigos ANSI se agregan después de rellenar, para no desalinear).
pub fn table(specs: &[RouteSpec]) -> String {
    if specs.is_empty() {
        return String::new();
    }
    let rows = filas(specs);
    let mut w = ["MÉTODO".width(), "RUTA".width(), "ACCESO".width(), "DESCRIPCIÓN".width()];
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
            let pads: Vec<String> =
                r.iter().enumerate().map(|(i, c)| " ".repeat(w[i] - c.width())).collect();
            out.push_str(&format!(
                "  {}{}   {}{}   {}{}   {}\n",
                method_c, pads[0], r[1], pads[1], acc_c, pads[2], r[3].dimmed()
            ));
        }
        out.push_str(&format!("  {}\n", rule.dimmed()));
    } else {
        out.push_str(&format!(
            "  {:<width$}   {:<width2$}   {:<width3$}   {}\n",
            "MÉTODO", "RUTA", "ACCESO", "DESCRIPCIÓN",
            width = w[0],
            width2 = w[1],
            width3 = w[2]
        ));
        for r in &rows {
            out.push_str(&format!(
                "  {:<width$}   {:<width2$}   {:<width3$}   {}\n",
                r[0], r[1], r[2], r[3],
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

/// Informe legible de un error de arranque: resumen, cadena de causas,
/// campos del servidor si es un `DbError` y una pista solo cuando hay certeza.
pub struct ErrorReport {
    pub resumen: String,
    pub causas: Vec<String>,
    pub campos: Vec<(String, String)>,
    pub pista: Option<String>,
}

impl ErrorReport {
    /// Arma el informe recorriendo `source()` y detectando `DbError` e
    /// `io::Error` en la cadena. La contraseña nunca queda expuesta: el
    /// llamador pasa el texto por `redact` antes de imprimir.
    pub fn from_err(e: &(dyn StdError + 'static)) -> Self {
        let todo = diag::causas(e);
        let resumen = todo[0].clone();
        let causas = todo.iter().skip(1).enumerate().map(|(i, c)| format!("{}  {}", i + 1, c)).collect();
        let mut campos = Vec::new();
        let mut pista = None;
        // Un solo recorrido: detecta DbError e io::Error a la vez.
        if let Some(db) = diag::buscar::<DbError>(e) {
            campos.push(("sqlstate".to_string(), db.code().code().to_string()));
            campos.push(("severidad".to_string(), db.severity().to_string()));
            campos.push(("mensaje".to_string(), db.message().to_string()));
            if let Some(d) = db.detail() {
                campos.push(("detalle".to_string(), d.to_string()));
            }
            if let Some(h) = db.hint() {
                campos.push(("sugerencia".to_string(), h.to_string()));
            }
            if let Some(s) = db.schema() {
                campos.push(("esquema".to_string(), s.to_string()));
            }
            if let Some(t) = db.table() {
                campos.push(("tabla".to_string(), t.to_string()));
            }
            if let Some(c) = db.column() {
                campos.push(("columna".to_string(), c.to_string()));
            }
            if let Some(c) = db.constraint() {
                campos.push(("constraint".to_string(), c.to_string()));
            }
            if let Some(p) = db.position() {
                campos.push(("posición".to_string(), format!("{:?}", p)));
            }
            if let Some(w) = db.where_() {
                campos.push(("donde".to_string(), w.to_string()));
            }
            if let Some(f) = db.file() {
                campos.push(("archivo".to_string(), f.to_string()));
            }
            if let Some(l) = db.line() {
                campos.push(("línea".to_string(), l.to_string()));
            }
            if let Some(r) = db.routine() {
                campos.push(("rutina".to_string(), r.to_string()));
            }
            pista = match db.code().code() {
                "28P01" | "28000" => {
                    Some("credenciales rechazadas: revisá DATABASE_URL".to_string())
                }
                "3D000" => Some("la base no existe: creala con createdb".to_string()),
                "57P03" => {
                    Some("Postgres arrancando, reintentá en unos segundos".to_string())
                }
                _ => None,
            };
        }
        if pista.is_none()
            && let Some(io) = diag::buscar::<std::io::Error>(e)
        {
            pista = match io.kind() {
                std::io::ErrorKind::ConnectionRefused => {
                    Some("no hay nada escuchando en el destino".to_string())
                }
                std::io::ErrorKind::TimedOut => {
                    Some("timeout esperando al servidor".to_string())
                }
                _ => None,
            };
        }
        Self {
            resumen,
            causas,
            campos,
            pista,
        }
    }
}
