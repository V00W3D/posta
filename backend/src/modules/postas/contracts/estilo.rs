//! Estilo visual de la posta (papelito): valida y normaliza el JSONB `estilo`.
//! Lo comparten crear y editar: `{borde, intensidad, textura, fuente, tinta}` con
//! defaults recto/1/papel/texto/auto. Valor fuera de lista es 400.

use crate::utils::error::AppError;

/// Normaliza el estilo: aplica defaults y rechaza valores fuera de lista.
/// `None` (campo ausente) = defaults completos.
pub fn normalizar(estilo: Option<&serde_json::Value>) -> Result<serde_json::Value, AppError> {
    let mala = |c: &str| AppError::Validation(format!("estilo.{c} inválido"));
    let get = |k: &str| estilo.and_then(|v| v.get(k)).and_then(|v| v.as_str());
    let borde = get("borde").unwrap_or("recto");
    if !matches!(borde, "recto" | "spikes" | "waves" | "torn") {
        return Err(mala("borde: vale recto, spikes, waves o torn"));
    }
    let intensidad = estilo
        .and_then(|v| v.get("intensidad"))
        .and_then(|v| v.as_u64())
        .unwrap_or(1);
    if !(1..=3).contains(&intensidad) {
        return Err(mala("intensidad: vale 1, 2 o 3"));
    }
    let textura = get("textura").unwrap_or("papel");
    if !matches!(textura, "papel" | "kraft" | "cuadriculado") {
        return Err(mala("textura: vale papel, kraft o cuadriculado"));
    }
    let fuente = get("fuente").unwrap_or("texto");
    if !matches!(fuente, "display" | "texto" | "mono") {
        return Err(mala("fuente: vale display, texto o mono"));
    }
    let tinta = get("tinta").unwrap_or("auto");
    if !matches!(
        tinta,
        "auto" | "marfil" | "arena" | "celeste" | "menta" | "rosa" | "lila"
    ) {
        return Err(mala(
            "tinta: vale auto, marfil, arena, celeste, menta, rosa o lila",
        ));
    }
    Ok(serde_json::json!({
        "borde": borde,
        "intensidad": intensidad,
        "textura": textura,
        "fuente": fuente,
        "tinta": tinta,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_sin_campo() {
        let v = normalizar(None).unwrap();
        assert_eq!(v["borde"], "recto");
        assert_eq!(v["intensidad"], 1);
        assert_eq!(v["textura"], "papel");
        assert_eq!(v["fuente"], "texto");
        assert_eq!(v["tinta"], "auto");
    }

    #[test]
    fn rechaza_fuera_de_lista() {
        for e in [
            serde_json::json!({"borde": "nube"}),
            serde_json::json!({"intensidad": 9}),
            serde_json::json!({"textura": "marmol"}),
            serde_json::json!({"fuente": "comic"}),
            serde_json::json!({"tinta": "neon"}),
        ] {
            assert!(normalizar(Some(&e)).is_err());
        }
    }
}
