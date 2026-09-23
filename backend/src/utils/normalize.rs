use serde::{Deserialize, Deserializer};

// Aplica `f` al string recortado; punto único de normalización.
fn map_str<'de, D>(d: D, f: impl FnOnce(String) -> String) -> Result<String, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(f(String::deserialize(d)?.trim().to_string()))
}

/// Normaliza un string al parsear: recorta espacios de ambos lados.
///
/// El service recibe el valor ya masticado y nunca llama `.trim()`.
pub fn trim<'de, D>(d: D) -> Result<String, D::Error>
where
    D: Deserializer<'de>,
{
    map_str(d, |s| s)
}

/// Normaliza un string al parsear: recorta y pasa a minúsculas.
/// Se usa en campos comparados sin distinguir mayúsculas, como el email.
pub fn lower<'de, D>(d: D) -> Result<String, D::Error>
where
    D: Deserializer<'de>,
{
    map_str(d, |s| s.to_lowercase())
}

/// Normaliza una lista al parsear: recorta cada elemento y descarta vacíos.
/// Lo que llega al service ya está listo para usarse, sin `.iter().filter()` repetido.
pub fn clean_list<'de, D>(d: D) -> Result<Vec<String>, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(Vec::<String>::deserialize(d)?
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect())
}
