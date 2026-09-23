//! Utilidades de dominio auth: saben qué es un nombre, un kind o una sesión.
//!
//! Corte con `utils/` global: acá vive lo que necesita conocer el dominio
//! (los kinds `first`/`additional`/`last`, la posición 1-based que exige el
//! `CHECK`); lo agnóstico (hashear, tokens, SQL crudo) queda en `utils/`.
//! Nada se extrae acá por adivinación: solo lo que ya usan 2+ endpoints.

/// Parte los nombres ya limpios en las tres columnas paralelas que pide el
/// `UNNEST` de `user_names`: kinds de dominio, textos y posiciones 1-based.
///
/// `positions` es `i16` porque la columna es `SMALLINT`: un `i32` compila
/// pero Postgres lo rechaza al serializar (ver test `register_sql_types`).
pub fn split_names<'a>(
    first: &'a str,
    middle: &'a [String],
    last: &'a [String],
) -> (Vec<&'a str>, Vec<&'a str>, Vec<i16>) {
    let mut kinds = vec!["first"];
    let mut names = vec![first];
    let mut positions = vec![1];
    for (kind, list) in [
        ("additional", middle),
        ("last", last),
    ] {
        for (i, n) in list.iter().enumerate() {
            kinds.push(kind);
            names.push(n);
            positions.push(i as i16 + 1);
        }
    }
    (kinds, names, positions)
}
