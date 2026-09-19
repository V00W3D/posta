// TYPE: Functional
// ROLE: Traza dev con color — consola legible en CARGO_MODE=dev.
// RESPONSIBILITY: Pintar líneas `[HH:MM:ss.ms - DD/MM/YYYY] mensaje` con
//                  fondo intenso según tono. Apagado total fuera de dev.
// DEFINES: Show, note + primitivas internas (DEV, Tone, line, j, ms).

use serde::Serialize;

use crate::config::is_dev;
use crate::error::AppError;

/// Trazabilidad de cada request. Apagada fuera de dev: ni serializa ni mide.
/// El flag vive en config::is_dev (se lee una vez).
pub(super) fn dev() -> bool {
    is_dev()
}

/// Cuánto volcar del output. Las listas revientan el log: Hidden.
/// Elegido por endpoint al montar (cambiar el variant = cambiar el nivel).
#[derive(Debug, Clone, Copy)]
pub enum Show {
    /// Vuelca el JSON completo. Respuestas chicas.
    Full,
    /// Solo `Output:-`. Listas.
    Hidden,
}

/// Tono de la línea: bueno (verde), malo (rojo), narración (azul), aviso (amarillo).
#[derive(Debug, Clone, Copy)]
pub(super) enum Tone {
    Good,
    Bad,
    Neutral,
    Warn,
}

/// `[HH:MM:ss.ms - DD/MM/YYYY] mensaje` con el bloque pintado según tono:
/// negro en negrita sobre fondo intenso.
pub(super) fn line(tone: Tone, msg: String) {
    use owo_colors::OwoColorize;

    let tag = format!(
        "[{}]",
        chrono::Local::now().format("%H:%M:%S%.3f - %d/%m/%Y")
    );
    let tag = match tone {
        Tone::Good => tag.black().bold().on_bright_green().to_string(),
        Tone::Bad => tag.black().bold().on_bright_red().to_string(),
        Tone::Neutral => tag.black().bold().on_bright_blue().to_string(),
        Tone::Warn => tag.black().bold().on_bright_yellow().to_string(),
    };
    println!("{tag} {msg}");
}

/// Claves que nunca se loguean en claro (ni input ni output).
fn is_secret(key: &str) -> bool {
    let k = key.to_ascii_lowercase();
    k.contains("password") || k.contains("pass_hash") || k.contains("token") || k.contains("secret")
}

/// Reemplaza valores de claves secretas por "***", recursivo.
fn redact(value: &mut serde_json::Value) {
    match value {
        serde_json::Value::Object(map) => {
            for (k, v) in map.iter_mut() {
                if is_secret(k) {
                    *v = serde_json::Value::String("***".into());
                } else {
                    redact(v);
                }
            }
        }
        serde_json::Value::Array(items) => {
            for item in items {
                redact(item);
            }
        }
        _ => {}
    }
}

pub(super) fn j<T: Serialize>(v: &T) -> String {
    let mut value =
        serde_json::to_value(v).unwrap_or(serde_json::Value::String("<no serializable>".into()));
    redact(&mut value);
    serde_json::to_string(&value).unwrap_or_else(|_| "<no serializable>".into())
}

pub(super) fn ms(t0: std::time::Instant) -> String {
    format!("{:.2}", t0.elapsed().as_secs_f64() * 1000.0)
}

/// La validación fallida es aviso (amarillo: culpa del cliente, el server
/// está sano); cualquier otro error es malo (rojo).
pub(super) fn tone_for(e: &AppError) -> Tone {
    match e {
        AppError::Validation(_) => Tone::Warn,
        _ => Tone::Bad,
    }
}

/// Una línea azul con un dato local del handler (el input resumido).
/// Es la única línea de logging que vive afuera: solo el handler tiene el dato.
/// Nota: el resumen se formatea siempre (una línea barata); el volcado JSON
/// completo y la medición solo ocurren en dev.
pub fn note(method: &'static str, path: &'static str, input: &str) {
    if dev() {
        line(Tone::Neutral, format!("{method} {path} → input: {input}"));
    }
}

/// Veredicto por código HTTP para el wrapper Traced.
pub(super) fn tone_for_status(status: axum::http::StatusCode) -> (Tone, &'static str) {
    if status.is_success() {
        (Tone::Good, "EXITO")
    } else if status.is_client_error() {
        (Tone::Warn, "FALLO")
    } else {
        (Tone::Bad, "FALLO")
    }
}
