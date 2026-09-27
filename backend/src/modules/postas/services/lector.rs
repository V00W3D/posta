//! Lector IA determinista del chat: reglas sin dependencias.
//! Normaliza a minúsculas sin tildes y busca palabras clave rioplatenses;
//! solo propone (`Deteccion`), nunca escribe ni resuelve nada solo.

use crate::modules::postas::contracts::mensajes::Deteccion;

/// Pasa el texto a minúsculas sin tildes para comparar insensible.
fn normalizar(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .map(|c| match c {
            'á' | 'à' | 'ä' | 'â' => 'a',
            'é' | 'è' | 'ë' | 'ê' => 'e',
            'í' | 'ì' | 'ï' | 'î' => 'i',
            'ó' | 'ò' | 'ö' | 'ô' => 'o',
            'ú' | 'ù' | 'ü' | 'û' => 'u',
            'ñ' => 'n',
            otro => otro,
        })
        .collect()
}

/// ¿El texto normalizado contiene alguna de las claves?
fn contiene(norm: &str, claves: &[&str]) -> bool {
    claves.iter().any(|k| norm.contains(k))
}

/// Extrae el texto crudo después de una clave (`en <lugar>`, `a las <hora>`).
/// Devuelve el resto recortado hasta 80 caracteres o `None` si no hay nada.
fn extraer_detras(norm: &str, claves: &[&str]) -> Option<String> {
    for k in claves {
        if let Some(pos) = norm.find(k) {
            let resto = norm[pos + k.len()..].trim();
            let resto = resto.trim_start_matches([':', '-', ' ']);
            if !resto.is_empty() {
                let corte: String = resto.chars().take(80).collect();
                return Some(corte.trim().to_string());
            }
        }
    }
    None
}

/// Lee un mensaje y devuelve las detecciones (puede ser más de una).
/// `acuerdo` = nos vemos / mañana / hora / lugar; `entrega` = gracias /
/// me llegó / entregado / listo / recibido; `cancelacion` = no puedo /
/// cancelo / no voy. Si no ve nada, devuelve vacío.
pub fn leer(cuerpo: &str) -> Vec<Deteccion> {
    let norm = normalizar(cuerpo);
    let mut out = Vec::new();
    // Orden fijo: cancelación primero (si cancela, el resto no importa tanto
    // pero igual se reporta; el cliente decide qué mostrar).
    if contiene(
        &norm,
        &[
            "no puedo",
            "cancelo",
            "cancela",
            "no voy",
            "no va a poder",
            "se suspende",
        ],
    ) {
        out.push(Deteccion {
            tipo: "cancelacion".to_string(),
            resumen: "el vecino avisa que no puede".to_string(),
            accion: "registrar_cancelacion".to_string(),
        });
    }
    if contiene(
        &norm,
        &[
            "nos vemos",
            "manana",
            "hora",
            "lugar",
            "en punto",
            "a las",
            "paso a buscar",
            "te espero",
        ],
    ) {
        let detalle = extraer_detras(&norm, &["nos vemos en ", "nos vemos ", "en ", "a las "])
            .map(|d| format!("acuerdo: {d}"))
            .unwrap_or_else(|| "acuerdo de encuentro".to_string());
        out.push(Deteccion {
            tipo: "acuerdo".to_string(),
            resumen: detalle,
            accion: "fijar_encuentro".to_string(),
        });
    }
    if contiene(
        &norm,
        &[
            "gracias",
            "me llego",
            "entregado",
            "listo",
            "recibido",
            "ya lo tengo",
            "todo bien",
        ],
    ) {
        out.push(Deteccion {
            tipo: "entrega".to_string(),
            resumen: "el vecino confirma la entrega".to_string(),
            accion: "proponer_cierre".to_string(),
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn acuerdo_basico() {
        let d = leer("Nos vemos mañana a las 18 en la plaza");
        assert!(
            d.iter()
                .any(|x| x.tipo == "acuerdo" && x.accion == "fijar_encuentro")
        );
    }

    #[test]
    fn acuerdo_con_tildes_y_mayusculas() {
        let d = leer("NOS VEMOS MAÑANA, ¿TE PARECE?");
        assert!(d.iter().any(|x| x.tipo == "acuerdo"));
    }

    #[test]
    fn no_acuerdo_falso() {
        assert!(leer("che, ¿cómo andás?").is_empty());
    }

    #[test]
    fn entrega_basica() {
        let d = leer("Gracias, me llegó todo bien");
        assert!(
            d.iter()
                .any(|x| x.tipo == "entrega" && x.accion == "proponer_cierre")
        );
    }

    #[test]
    fn entrega_con_tilde() {
        assert!(
            leer("RECIBIDO, GRACIAS")
                .iter()
                .any(|x| x.tipo == "entrega")
        );
    }

    #[test]
    fn no_entrega_falsa() {
        assert!(leer("¿cuándo entregás?").is_empty());
    }

    #[test]
    fn cancelacion_basica() {
        let d = leer("al final no puedo, cancelo");
        assert!(
            d.iter()
                .any(|x| x.tipo == "cancelacion" && x.accion == "registrar_cancelacion")
        );
    }

    #[test]
    fn cancelacion_con_mayuscula() {
        assert!(
            leer("NO VOY a poder ir")
                .iter()
                .any(|x| x.tipo == "cancelacion")
        );
    }

    #[test]
    fn no_cancelacion_falsa() {
        assert!(leer("puedo pasar hoy").is_empty());
    }
}
