// TYPE: Functional
// ROLE: Normalización en el contrato estilo zod.
// RESPONSIBILITY: trim/lower/upper/clean_list para deserialize_with. El Input
//                  llega normalizado: el service nunca trimmea ni filtra.
// MAIN OPERATION: trim(), lower(), upper(), clean_list().

use serde::{Deserialize, Deserializer};

pub fn trim<'de, D>(d: D) -> Result<String, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(String::deserialize(d)?.trim().to_string())
}

pub fn lower<'de, D>(d: D) -> Result<String, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(String::deserialize(d)?.trim().to_lowercase())
}

pub fn upper<'de, D>(d: D) -> Result<String, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(String::deserialize(d)?.trim().to_uppercase())
}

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
