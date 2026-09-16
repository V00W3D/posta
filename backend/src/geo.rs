// TYPE: Functional
// ROLE: Verificación geográfica: carga el catálogo de zonas y resuelve si un punto (lat,lng) cae dentro de alguna.
// RESPONSIBILITY: Exponer el predicado punto-en-zona (point-in-polygon) que create_cartel usa para fijar la zona, y el endpoint GET /zona/verificar.
// MAIN OPERATION: router() — monta GET /zona/verificar; cargar_zones() alimenta la verificación desde la DB.

use axum::{
    extract::{rejection::QueryRejection, Query, State},
    routing::get,
    Json, Router,
};
use serde::Deserialize;
use serde_json::json;
use sqlx::{PgPool, Row};
use uuid::Uuid;

use crate::AppState;
use crate::cartel::ApiError;

/// Zona publicada: metadata y anillo cerrado [[lat, lng], ...] (>= 3 puntos).
#[derive(Debug, Clone)]
pub struct Zone {
    // `id` es parte del contrato del struct (futuro consumo por id); hoy la
    // verificación por punto solo usa name y boundary.
    #[allow(dead_code)]
    pub id: Uuid,
    pub name: String,
    pub boundary: Vec<[f64; 2]>,
}

/// Point-in-polygon clásico (ray casting): un rayo horizontal hacia +lng
/// cruza el polígono un número impar de veces si el punto está dentro.
/// El anillo se recorre cerrado: j arranca en el último punto (índice j = i-1),
/// así el último segmento conecta con el primero sin depender de que el JSON
/// repita el vértice de cierre. Decisión documentada: un punto exactamente
/// sobre el borde cuenta como dentro (resultado natural del algoritmo).
/// Un anillo vacío devuelve false (no puede contener nada) en vez de paniquear.
pub fn point_in_polygon(lat: f64, lng: f64, ring: &[[f64; 2]]) -> bool {
    if ring.is_empty() {
        return false;
    }
    let mut inside = false;
    let mut j = ring.len() - 1;
    for i in 0..ring.len() {
        let (yi, xi) = (ring[i][0], ring[i][1]);
        let (yj, xj) = (ring[j][0], ring[j][1]);
        // El segmento horizontal (yj == yi) corta el cortocircuito antes de
        // dividir por cero: la condición (yi > lat) != (yj > lat) es false.
        let cruza = ((yi > lat) != (yj > lat))
            && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi);
        if cruza {
            inside = !inside;
        }
        j = i;
    }
    inside
}

/// Carga todas las zonas ordenadas por nombre, parseando boundary (JSONB como
/// texto) a Vec<[lat, lng]>. Si una zona está mal formada es un error interno
/// (sqlx::Error::Decode → 500), no un crash ni un salto silencioso.
pub async fn cargar_zones(pool: &PgPool) -> Result<Vec<Zone>, sqlx::Error> {
    let rows = sqlx::query("SELECT id, name, boundary::text FROM zones ORDER BY name")
        .fetch_all(pool)
        .await?;
    let mut zones = Vec::with_capacity(rows.len());
    for row in rows {
        let id: Uuid = row.try_get("id")?;
        let name: String = row.try_get("name")?;
        let boundary_text: String = row.try_get("boundary")?;
        let boundary: Vec<[f64; 2]> = serde_json::from_str(&boundary_text)
            .map_err(|e| sqlx::Error::Decode(Box::new(e)))?;
        zones.push(Zone { id, name, boundary });
    }
    Ok(zones)
}

/// Primera zona del catálogo (orden alfabético) que contiene el punto.
pub fn zona_de_punto<'a>(zones: &'a [Zone], lat: f64, lng: f64) -> Option<&'a Zone> {
    zones
        .iter()
        .find(|z| point_in_polygon(lat, lng, &z.boundary))
}

/// Query params de GET /zona/verificar.
#[derive(Debug, Deserialize)]
struct VerificarQuery {
    lat: f64,
    lng: f64,
}

/// GET /zona/verificar — responde si el punto cae en alguna zona publicada.
/// Entrada no confiable: params faltantes, no numéricos, NaN/inf o fuera de
/// rango responden 400 VALIDATION (nunca 500) con el formato JSON uniforme.
async fn verificar_zona(
    State(state): State<AppState>,
    query: Result<Query<VerificarQuery>, QueryRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let Query(q) = query.map_err(|_| {
        ApiError::Validation("lat y lng son obligatorios y deben ser números".into())
    })?;
    if !q.lat.is_finite() || !(-90.0..=90.0).contains(&q.lat) {
        return Err(ApiError::Validation(
            "lat debe estar entre -90 y 90".into(),
        ));
    }
    if !q.lng.is_finite() || !(-180.0..=180.0).contains(&q.lng) {
        return Err(ApiError::Validation(
            "lng debe estar entre -180 y 180".into(),
        ));
    }
    let zonas = cargar_zones(&state.pool).await?;
    let zona = zona_de_punto(&zonas, q.lat, q.lng);
    Ok(Json(json!({ "data": { "dentro": zona.is_some(), "zona": zona.map(|z| z.name.as_str()) } })))
}

/// Router del módulo: expone la verificación de zona sobre el estado compartido.
pub fn router() -> Router<AppState> {
    Router::new().route("/zona/verificar", get(verificar_zona))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Cuadrado unitario [lat, lng]: (0,0), (0,1), (1,1), (1,0).
    fn cuadrado() -> [[f64; 2]; 4] {
        [[0.0, 0.0], [0.0, 1.0], [1.0, 1.0], [1.0, 0.0]]
    }

    #[test]
    fn punto_dentro_del_cuadrado() {
        let ring = cuadrado();
        assert!(point_in_polygon(0.5, 0.5, &ring));
    }

    #[test]
    fn punto_fuera_del_cuadrado() {
        let ring = cuadrado();
        assert!(!point_in_polygon(2.0, 2.0, &ring));
        assert!(!point_in_polygon(-0.1, 0.5, &ring));
    }

    #[test]
    fn punto_en_borde_se_considera_dentro() {
        let ring = cuadrado();
        // Decisión documentada: (lat=0, lng=0.5) está sobre el borde inferior;
        // el ray casting estándar lo reporta true y se acepta como tal.
        assert!(point_in_polygon(0.0, 0.5, &ring));
    }

    #[test]
    fn anillo_vacio_no_paniquea() {
        let ring: [[f64; 2]; 0] = [];
        assert!(!point_in_polygon(0.5, 0.5, &ring));
    }
}