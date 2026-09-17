// TYPE: Functional
// ROLE: Verificación geográfica: carga el catálogo de zonas y resuelve si un punto cae dentro de alguna.
// RESPONSIBILITY: Exponer el predicado punto-en-zona que create_report usa para fijar la zona, y el endpoint GET /zona/verificar.
// MAIN OPERATION: routes() — monta GET /zona/verificar; load_zones() alimenta la verificación desde la DB.

use axum::{
    Json,
    extract::{Query, rejection::QueryRejection},
};
use serde::{Deserialize, Serialize};
use sqlx::{PgPool, Row};
use uuid::Uuid;

use crate::utils::error::AppError;
use crate::utils::types::{Data, Response};

#[derive(Debug, Clone)]
pub struct Zone {
    #[allow(dead_code)]
    pub id: Uuid,
    pub name: String,
    pub boundary: Vec<[f64; 2]>,
}

pub fn point_in_polygon(lat: f64, lng: f64, ring: &[[f64; 2]]) -> bool {
    if ring.is_empty() { return false; }
    let mut inside = false;
    let mut j = ring.len() - 1;
    for i in 0..ring.len() {
        let (yi, xi) = (ring[i][0], ring[i][1]);
        let (yj, xj) = (ring[j][0], ring[j][1]);
        let crosses = ((yi > lat) != (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi);
        if crosses { inside = !inside; }
        j = i;
    }
    inside
}

pub async fn load_zones(pool: &PgPool) -> Result<Vec<Zone>, sqlx::Error> {
    let rows = sqlx::query("SELECT id, name, boundary::text FROM zones ORDER BY name")
        .fetch_all(pool).await?;
    let mut zones = Vec::with_capacity(rows.len());
    for row in rows {
        let id: Uuid = row.try_get("id")?;
        let name: String = row.try_get("name")?;
        let boundary_text: String = row.try_get("boundary")?;
        let boundary: Vec<[f64; 2]> = serde_json::from_str(&boundary_text).map_err(|e| sqlx::Error::Decode(Box::new(e)))?;
        zones.push(Zone { id, name, boundary });
    }
    Ok(zones)
}

pub fn zone_for_point(zones: &[Zone], lat: f64, lng: f64) -> Option<&Zone> {
    zones.iter().find(|z| point_in_polygon(lat, lng, &z.boundary))
}

#[derive(Debug, Deserialize)]
struct VerifyQuery {
    lat: f64,
    lng: f64,
}

#[derive(Serialize)]
pub struct ZoneVerifyOut {
    pub dentro: bool,
    pub zona: Option<String>,
}

async fn verify_zone(
    query: Result<Query<VerifyQuery>, QueryRejection>,
) -> Response<Json<Data<ZoneVerifyOut>>> {
    let Query(q) = query.map_err(|_| AppError::Validation("lat and lng are required and must be numbers".into()))?;
    if !q.lat.is_finite() || !(-90.0..=90.0).contains(&q.lat) {
        return Err(AppError::Validation("lat must be between -90 and 90".into()));
    }
    if !q.lng.is_finite() || !(-180.0..=180.0).contains(&q.lng) {
        return Err(AppError::Validation("lng must be between -180 and 180".into()));
    }
    let zones = load_zones(&crate::config::pgsql::POOL).await?;
    let zone = zone_for_point(&zones, q.lat, q.lng);
    Ok(Json(Data::new(ZoneVerifyOut {
        dentro: zone.is_some(),
        zona: zone.map(|z| z.name.clone()),
    })))
}

pub fn routes() -> axum::Router {
    r!(("GET", "/zona/verificar", verify_zone))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn square() -> [[f64; 2]; 4] {
        [[0.0, 0.0], [0.0, 1.0], [1.0, 1.0], [1.0, 0.0]]
    }

    #[test]
    fn point_inside_square() {
        let ring = square();
        assert!(point_in_polygon(0.5, 0.5, &ring));
    }

    #[test]
    fn point_outside_square() {
        let ring = square();
        assert!(!point_in_polygon(2.0, 2.0, &ring));
        assert!(!point_in_polygon(-0.1, 0.5, &ring));
    }

    #[test]
    fn point_on_boundary_is_inside() {
        let ring = square();
        assert!(point_in_polygon(0.0, 0.5, &ring));
    }

    #[test]
    fn empty_ring_does_not_panic() {
        let ring: [[f64; 2]; 0] = [];
        assert!(!point_in_polygon(0.5, 0.5, &ring));
    }
}
