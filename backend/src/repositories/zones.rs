// TYPE: Functional
// ROLE: Persistencia de zonas + matemática punto-en-polígono.
// RESPONSIBILITY: Cargar el catálogo y decidir si un punto cae adentro.
//                  Lo usan handlers/verify_zone y handlers/write_postas.
// DEFINES: Zone, point_in_polygon, load_zones, zone_for_point.

use sqlx::{PgPool, Row};
use uuid::Uuid;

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
