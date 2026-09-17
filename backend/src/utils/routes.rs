// TYPE: Functional
// ROLE: Macro de rutas — mapea HTTP method + path a handlers.
// RESPONSIBILITY: Eliminar verbosidad de .route().route() y axum::routing::post/get/etc.
// DEFINES: r!() macro que genera un Router con las rutas indicadas.

/// Macro para declarar rutas y componer sub-routers de forma compacta.
///
/// Acepta 3-tuples `("METHOD", "/path", handler)` y expresiones de sub-router
/// como `auth::routes()`. Los items se separan con comas.
///
/// ```ignore
/// r!(
///     ("GET", "/health", health),
///     auth::routes(),
///     posta::routes(),
/// )
/// ```
#[macro_export]
macro_rules! r {
    // Caso base: sin items → router vacío
    () => { axum::Router::new() };

    // Item es una 3-tupla: ("METHOD", "/path", handler)
    (($method:expr, $path:expr, $handler:expr) $(, $($rest:tt)*)?) => {{
        let __route = axum::Router::new().route($path, match $method {
            "GET"    => axum::routing::get($handler),
            "POST"   => axum::routing::post($handler),
            "PUT"    => axum::routing::put($handler),
            "PATCH"  => axum::routing::patch($handler),
            "DELETE" => axum::routing::delete($handler),
            _ => panic!("Método HTTP no soportado: {}", $method),
        });
        // Si hay más items, los mergea recursivamente
        __route $(.merge(r!($($rest)*)))?
    }};

    // Item es una expresión de sub-router (ej: auth::routes(), una variable, etc.)
    ($subrouter:expr $(, $($rest:tt)*)?) => {{
        $subrouter $(.merge(r!($($rest)*)))?
    }};
}
