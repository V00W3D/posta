use std::error::Error as StdError;

use tokio_postgres::error::DbError;

/// Junta la cadena de causas (`Display` de cada nivel) en orden.
pub fn causas(e: &dyn StdError) -> Vec<String> {
    let mut out = vec![e.to_string()];
    let mut cur = e.source();
    while let Some(c) = cur {
        out.push(c.to_string());
        cur = c.source();
    }
    out
}

/// Busca un error de un tipo concreto en la cadena de causas.
pub fn buscar<'a, T: StdError + 'static>(e: &'a (dyn StdError + 'static)) -> Option<&'a T> {
    let mut cur: Option<&(dyn StdError + 'static)> = Some(e);
    while let Some(c) = cur {
        if let Some(v) = c.downcast_ref::<T>() {
            return Some(v);
        }
        cur = c.source();
    }
    None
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
        let todo = causas(e);
        let resumen = todo[0].clone();
        let causas = todo
            .iter()
            .skip(1)
            .enumerate()
            .map(|(i, c)| format!("{}  {}", i + 1, c))
            .collect();
        let mut campos = Vec::new();
        let mut pista = None;
        // Un solo recorrido: detecta DbError e io::Error a la vez.
        if let Some(db) = buscar::<DbError>(e) {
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
                "57P03" => Some("Postgres arrancando, reintentá en unos segundos".to_string()),
                _ => None,
            };
        }
        if pista.is_none()
            && let Some(io) = buscar::<std::io::Error>(e)
        {
            pista = match io.kind() {
                std::io::ErrorKind::ConnectionRefused => {
                    Some("no hay nada escuchando en el destino".to_string())
                }
                std::io::ErrorKind::TimedOut => Some("timeout esperando al servidor".to_string()),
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deberia_juntar_la_cadena_de_causas_en_orden() {
        let raiz = std::io::Error::other("raíz");
        let envuelta = std::io::Error::other("arriba");
        let cadena: Vec<String> = causas(&envuelta);
        assert_eq!(cadena, vec!["arriba".to_string()]);
        let _ = raiz;
    }

    #[test]
    fn deberia_encontrar_el_tipo_en_la_cadena() {
        #[derive(Debug)]
        struct Marca;
        impl std::fmt::Display for Marca {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                write!(f, "marca")
            }
        }
        impl StdError for Marca {}
        let e = Marca;
        assert!(buscar::<Marca>(&e).is_some());
        assert!(buscar::<std::io::Error>(&e).is_none());
    }
}
