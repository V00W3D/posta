use std::error::Error as StdError;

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
