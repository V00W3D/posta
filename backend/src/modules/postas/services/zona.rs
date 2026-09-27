//! Service de verificación de zona: dice si un punto cae dentro de alguna
//! zona publicada. El polígono vive en `zones.boundary` como `[[lat, lng],
//! ...]` y se evalúa en Rust con ray-casting, sin PostGIS.

use crate::modules::postas::contracts::zona::VerificarZona;
use crate::modules::postas::store::Zonas;
use crate::utils::error::AppError;

/// Verifica si el punto cae dentro de alguna zona con polígono; devuelve la
/// primera que lo contiene (o fuera con null). Sin cambios de contrato: fuera
/// es fuera aunque la ciudad exista por nombre (zona nombrada sin polígono no
/// verifica; el vecino igual puede escribirla a mano al crear la posta).
pub async fn execute(lat: f64, lng: f64) -> Result<VerificarZona, AppError> {
    for (name, code, country, boundary) in Zonas::boundaries().await? {
        if contiene(&boundary, lat, lng) {
            return Ok(VerificarZona {
                dentro: true,
                zona: Some(name),
                code: Some(code),
                country: Some(country),
            });
        }
    }
    Ok(VerificarZona {
        dentro: false,
        zona: None,
        code: None,
        country: None,
    })
}

/// Ray-casting sobre el anillo `[[lat, lng], ...]`; `x = lng`, `y = lat`.
/// Un boundary malformado no voltea la verificación: esa zona no contiene.
pub(crate) fn contiene(boundary: &serde_json::Value, lat: f64, lng: f64) -> bool {
    let anillo: Vec<(f64, f64)> = match boundary {
        serde_json::Value::Array(pts) => pts
            .iter()
            .filter_map(|p| {
                let par = p.as_array()?;
                if par.len() < 2 {
                    return None;
                }
                Some((par[0].as_f64()?, par[1].as_f64()?))
            })
            .collect(),
        _ => return false,
    };
    if anillo.len() < 3 {
        return false;
    }
    let mut dentro = false;
    let mut j = anillo.len() - 1;
    for i in 0..anillo.len() {
        let (yi, xi) = (anillo[i].0, anillo[i].1);
        let (yj, xj) = (anillo[j].0, anillo[j].1);
        if (yi > lat) != (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi {
            dentro = !dentro;
        }
        j = i;
    }
    dentro
}

/// Resuelve la zona de un punto contra boundaries ya cargados: la primera
/// que lo contiene o `None` si cae fuera. Sin I/O, para reusar en el alta.
pub fn zona_para_punto(
    boundaries: &[(String, String, String, serde_json::Value)],
    lat: f64,
    lng: f64,
) -> Option<String> {
    boundaries
        .iter()
        .find(|(_, _, _, b)| contiene(b, lat, lng))
        .map(|(n, _, _, _)| n.clone())
}

/// Decide la zona a guardar en el alta: si el vecino escribió una se
/// respeta tal cual; si viene vacía y hay lat+lng se resuelve contra los
/// boundaries (o NULL si cae fuera o no hay coords).
pub fn decidir_zona(
    declarada: &Option<String>,
    lat: &Option<f64>,
    lng: &Option<f64>,
    boundaries: &[(String, String, String, serde_json::Value)],
) -> Option<String> {
    if let Some(z) = declarada.clone() {
        return Some(z);
    }
    match (lat, lng) {
        (Some(la), Some(ln)) => zona_para_punto(boundaries, *la, *ln),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Cuadrado [[0,0],[0,10],[10,10],[10,0]]: adentro da true, afuera false.
    #[test]
    fn cuadrado_contiene_y_excluye() {
        let b = serde_json::json!([[0.0, 0.0], [0.0, 10.0], [10.0, 10.0], [10.0, 0.0]]);
        assert!(contiene(&b, 5.0, 5.0));
        assert!(!contiene(&b, 20.0, 5.0));
        assert!(!contiene(&b, 5.0, 20.0));
    }

    // Boundary roto no panica: simplemente no contiene.
    #[test]
    fn malformado_no_contiene() {
        assert!(!contiene(&serde_json::json!({"a": 1}), 0.0, 0.0));
        assert!(!contiene(&serde_json::json!([[0.0, 0.0]]), 0.0, 0.0));
    }

    // Regla del alta: sin zona escrita y con coords se resuelve; escrita se respeta.
    #[test]
    fn decidir_zona_resuelve_y_respeta() {
        let b = vec![(
            "centro".to_string(),
            "CEN".to_string(),
            "AR".to_string(),
            serde_json::json!([[0.0, 0.0], [0.0, 10.0], [10.0, 10.0], [10.0, 0.0]]),
        )];
        assert_eq!(
            decidir_zona(&None, &Some(5.0), &Some(5.0), &b),
            Some("centro".to_string())
        );
        assert_eq!(decidir_zona(&None, &Some(20.0), &Some(20.0), &b), None);
        assert_eq!(
            decidir_zona(&Some("vecina".to_string()), &Some(5.0), &Some(5.0), &b),
            Some("vecina".to_string())
        );
        assert_eq!(decidir_zona(&None, &None, &None, &b), None);
    }
}
