//! Utilidades de dominio auth: saben qué es un nombre, un kind o una sesión.
//!
//! Corte con `utils/` global: acá vive lo que necesita conocer el dominio
//! (los kinds `first`/`additional`/`last`, la posición 1-based que exige el
//! `CHECK`); lo agnóstico (hashear, tokens, SQL crudo) queda en `utils/`.
//! Nada se extrae acá por adivinación: solo lo que ya usan 2+ endpoints.

/// Un nombre ya limpio con su kind de dominio y su posición 1-based.
pub struct NamedPart<'a> {
    /// Kind de dominio (`first`, `additional` o `last`).
    pub kind: &'a str,
    /// Texto del nombre.
    pub name: &'a str,
    /// Posición 1-based dentro de su kind (la columna es `SMALLINT`).
    pub position: i16,
}

/// Parte los nombres ya limpios en las partes que pide el `UNNEST` de
/// `user_names`: kinds de dominio, textos y posiciones 1-based.
///
/// `position` es `i16` porque la columna es `SMALLINT`: un `i32` compila
/// pero Postgres lo rechaza al serializar (ver test `register_sql_types`).
pub fn split_names<'a>(
    first: &'a str,
    middle: &'a [String],
    last: &'a [String],
) -> Vec<NamedPart<'a>> {
    let mut out = vec![NamedPart { kind: "first", name: first, position: 1 }];
    for (kind, list) in [
        ("additional", middle),
        ("last", last),
    ] {
        for (i, n) in list.iter().enumerate() {
            let position = i16::try_from(i + 1).expect("más nombres que un SMALLINT");
            out.push(NamedPart { kind, name: n, position });
        }
    }
    out
}
