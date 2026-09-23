// TYPE: Functional
// ROLE: Formato único de logs — owo-colors, tabla, máscara, reporte de error.
// RESPONSIBILITY: Paleta, detección de color, tag_ok/err, table, mask_url, ErrorReport.
// MAIN OPERATION: tag_ok(), table(), mask_url(), ErrorReport::from().

use std::error::Error as StdError;
use std::io::IsTerminal;

use owo_colors::OwoColorize;
use tokio_postgres::error::DbError;
use unicode_width::UnicodeWidthStr;

#[derive(Clone, Copy)]
pub enum Access {
    Public,
    Session,
    Admin,
}

/// Ficha de una ruta para el banner, la tabla y la spec OpenAPI.
/// `request` nombra el schema del body (None si no hay); `docs` es la
/// explicación larga del endpoint (markdown); `responses` lista cada código
/// con su explicación y un ejemplo JSON de muestra.
#[derive(Clone)]
pub struct RouteSpec {
    pub method: &'static str,
    pub path: &'static str,
    pub access: Access,
    pub about: &'static str,
    pub tag: &'static str,
    pub docs: Option<&'static str>,
    pub request: Option<&'static str>,
    pub request_example: Option<&'static str>,
    pub responses: &'static [DocResponse],
}

/// Una respuesta documentada: código, schema, explicación del estado en este
/// endpoint y un ejemplo JSON de muestra (se valida al armar la spec).
#[derive(Clone, Copy)]
pub struct DocResponse {
    pub code: u16,
    pub schema: &'static str,
    pub about: &'static str,
    pub example: Option<&'static str>,
}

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

// Paleta: etiqueta éxito verde negrita, error rojo negrita, valor comillas tenue, etc.
pub fn tag_ok(name: &str, value: &str) -> String {
    if !use_color() {
        return format!("[{}] '{}'", name, value);
    }
    format!(
        "{} {}",
        format!("[{}]", name).green().bold(),
        format!("'{}'", value).dimmed()
    )
}

pub fn tag_err(name: &str, value: &str) -> String {
    if !use_color() {
        return format!("[{}] '{}'", name, value);
    }
    format!(
        "{} {}",
        format!("[{}]", name).red().bold(),
        format!("'{}'", value).red()
    )
}

pub fn detalle(indent: usize, clave: &str, valor: &str) -> String {
    let pad = " ".repeat(indent);
    if !use_color() {
        return format!("{}{:12} {}", pad, clave, valor);
    }
    format!("{}{:12} {}", pad, clave.dimmed(), valor)
}

// Tabla con anchos calculados sobre texto plano, coloreado después
pub fn table(specs: &[RouteSpec]) -> String {
    if specs.is_empty() {
        return String::new();
    }
    // Calcular anchos sobre texto plano
    let mut w_method = "MÉTODO".width();
    let mut w_path = "RUTA".width();
    let mut w_access = "ACCESO".width();
    let mut w_desc = "DESCRIPCIÓN".width();
    for s in specs {
        w_method = w_method.max(s.method.width());
        w_path = w_path.max(s.path.width());
        let acc = match s.access {
            Access::Public => "público",
            Access::Session => "sesión",
            Access::Admin => "admin",
        };
        w_access = w_access.max(acc.width());
        w_desc = w_desc.max(s.about.width());
    }
    let total_w = w_method + 3 + w_path + 3 + w_access + 3 + w_desc;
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
            width = w_method,
            width2 = w_path,
            width3 = w_access
        ));
        out.push_str(&format!("  {}\n", rule.dimmed()));
        for s in specs {
            let method_c = match s.method {
                "GET" => format!("{}", s.method.green().bold()),
                "POST" => format!("{}", s.method.cyan().bold()),
                "PATCH" => format!("{}", s.method.magenta().bold()),
                "DELETE" => format!("{}", s.method.red().bold()),
                _ => format!("{}", s.method.white().bold()),
            };
            let acc_str = match s.access {
                Access::Public => "público",
                Access::Session => "sesión",
                Access::Admin => "admin",
            };
            let acc_c = match s.access {
                Access::Public => format!("{}", acc_str.dimmed()),
                Access::Session => format!("{}", acc_str),
                Access::Admin => format!("{}", acc_str.bold()),
            };
            // Colorear después de rellenar: calcular relleno con width plano, luego colorear
            let m_pad = " ".repeat(w_method - s.method.width());
            let p_pad = " ".repeat(w_path - s.path.width());
            let a_pad = " ".repeat(w_access - acc_str.width());
            out.push_str(&format!(
                "  {}{}   {}{}   {}{}   {}\n",
                method_c,
                m_pad,
                s.path,
                p_pad,
                acc_c,
                a_pad,
                s.about.dimmed()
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
            width = w_method,
            width2 = w_path,
            width3 = w_access
        ));
        for s in specs {
            let acc_str = match s.access {
                Access::Public => "público",
                Access::Session => "sesión",
                Access::Admin => "admin",
            };
            out.push_str(&format!(
                "  {:<width$}   {:<width2$}   {:<width3$}   {}\n",
                s.method,
                s.path,
                acc_str,
                s.about,
                width = w_method,
                width2 = w_path,
                width3 = w_access
            ));
        }
    }
    // Sin ANSI, sin regla ni tabla, ya está en out
    // Para no-terminal, el caller usa modo plano
    out
}

pub fn mask_url(cfg: &tokio_postgres::Config) -> String {
    let user = cfg.get_user().unwrap_or("unknown");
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
        "unknown".to_string()
    } else {
        hosts.join(",")
    };
    let port = cfg.get_ports().first().copied().unwrap_or(5432);
    let db = cfg.get_dbname().unwrap_or("unknown");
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
        let resumen = e.to_string();
        let mut causas = Vec::new();
        let mut cur = e.source();
        let mut idx = 1;
        while let Some(c) = cur {
            causas.push(format!("{}  {}", idx, c));
            cur = c.source();
            idx += 1;
        }
        // Detectar DbError
        let mut campos = Vec::new();
        let mut pista = None;
        // Buscar DbError en la cadena
        let mut cur2: Option<&(dyn StdError + 'static)> = Some(e);
        let mut db_err: Option<&DbError> = None;
        let mut io_err: Option<&std::io::Error> = None;
        while let Some(c) = cur2 {
            if let Some(db) = c.downcast_ref::<DbError>() {
                db_err = Some(db);
                break;
            }
            if let Some(io) = c.downcast_ref::<std::io::Error>() {
                io_err = Some(io);
                break;
            }
            cur2 = c.source();
        }
        // También buscar directamente si e es DbError
        if db_err.is_none() {
            if let Some(db) = e.downcast_ref::<DbError>() {
                db_err = Some(db);
            }
        }
        if let Some(db) = db_err {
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
            // Pista determinista
            let code = db.code().code();
            match code {
                "28P01" | "28000" => {
                    pista = Some("credenciales rechazadas: revisá DATABASE_URL".to_string())
                }
                "3D000" => pista = Some("la base no existe: creala con createdb".to_string()),
                "57P03" => {
                    pista = Some("Postgres arrancando, reintentá en unos segundos".to_string())
                }
                _ => {}
            }
        }
        if let Some(io) = io_err {
            match io.kind() {
                std::io::ErrorKind::ConnectionRefused => {
                    // Intentar extraer host:puerto del resumen
                    pista = Some("no hay nada escuchando en el destino".to_string());
                }
                std::io::ErrorKind::TimedOut => {
                    pista = Some("timeout esperando al servidor".to_string())
                }
                _ => {}
            }
        }
        if pista.is_none() {
            if resumen.contains("Connection refused") {
                pista = Some("no hay nada escuchando en el destino".to_string());
            } else if resumen.contains("timeout") {
                pista = Some("timeout esperando al servidor".to_string());
            }
        }
        Self {
            resumen,
            causas,
            campos,
            pista,
        }
    }
}
