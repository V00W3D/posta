//! Service de verificación de zona: dice si un punto cae dentro de alguna
//! zona publicada. El polígono vive en `zones.boundary` como `[[lat, lng],
//! ...]` y se evalúa en Rust con ray-casting, sin PostGIS.

use crate::modules::postas::contracts::zona::VerificarZona;
use crate::modules::postas::store::Zonas;
use crate::utils::error::AppError;

/// Verifica si el punto cae dentro de alguna zona; devuelve la primera que
/// lo contiene (o fuera con null).
pub async fn execute(lat: f64, lng: f64) -> Result<VerificarZona, AppError> {
    for (name, boundary) in Zonas::boundaries().await? {
        if contiene(&boundary, lat, lng) {
            return Ok(VerificarZona {
                dentro: true,
                zona: Some(name),
            });
        }
    }
    Ok(VerificarZona {
        dentro: false,
        zona: None,
    })
}

/// Ray-casting sobre el anillo `[[lat, lng], ...]`; `x = lng`, `y = lat`.
/// Un boundary malformado no voltea la verificación: esa zona no contiene.
fn contiene(boundary: &serde_json::Value, lat: f64, lng: f64) -> bool {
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
}
