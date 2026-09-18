// TYPE: Functional
// ROLE: Helpers de entorno — leer variables de forma cómoda.
// RESPONSIBILITY: Ocultar la ceremonia de std::env::var detrás de nombres claros.
// MAIN OPERATION: required() y optional() — leen ENV como strings legibles.

/// Lee una variable de entorno que DEBE existir. Si falta, paniquea con mensaje claro.
///
/// ```ignore
/// let db_url = env::required("DATABASE_URL");
/// ```
pub fn required(key: &str) -> String {
    std::env::var(key).unwrap_or_else(|_| panic!("{key} debe estar definida en .env"))
}

/// Lee una variable de entorno con valor por defecto.
///
/// ```ignore
/// let addr = env::optional("BIND_ADDR", "127.0.0.1:8080");
/// ```
pub fn optional(key: &str, default: &str) -> String {
    std::env::var(key).unwrap_or_else(|_| default.to_string())
}

/// Trazabilidad y logs extra solo en dev (`CARGO_MODE=dev` en .env).
/// Se lee una vez; fuera de dev todo el logging condicional es gratis.
pub fn is_dev() -> bool {
    static DEV: std::sync::LazyLock<bool> =
        std::sync::LazyLock::new(|| std::env::var("CARGO_MODE").as_deref() == Ok("dev"));
    *DEV
}
