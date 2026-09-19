// TYPE: Functional
// ROLE: Handler "verificar zona" — dice si un punto cae en zona publicada.
// RESPONSIBILITY: Entrada no confiable → 400, nunca 500.
//                  Cumple contracts/verify_zone.rs.
// MAIN OPERATION: handler().

use axum::extract::{Query, rejection::QueryRejection};

use crate::contracts::verify_zone::{Output, Params, VerifyZone};
use crate::db::pool;
use crate::error::AppError;
use crate::http::{Endpoint, Out, note, ok};
use crate::repositories::{load_zones, zone_for_point};

pub async fn handler(
    query: Result<Query<Params>, QueryRejection>,
) -> Out<Output> {
    let input = match &query {
        Ok(q) => format!("lat={} lng={}", q.lat, q.lng),
        Err(_) => "query inválida".into(),
    };
    note(VerifyZone::METHOD, VerifyZone::PATH, &input);
    let Query(q) = query.map_err(|_| AppError::Validation("lat y lng son obligatorios y deben ser números".into()))?;
    if !q.lat.is_finite() || !(-90.0..=90.0).contains(&q.lat) {
        return Err(AppError::Validation("lat debe estar entre -90 y 90".into()));
    }
    if !q.lng.is_finite() || !(-180.0..=180.0).contains(&q.lng) {
        return Err(AppError::Validation("lng debe estar entre -180 y 180".into()));
    }
    let zones = load_zones(pool()).await?;
    let zone = zone_for_point(&zones, q.lat, q.lng);
    ok(Output {
        dentro: zone.is_some(),
        zona: zone.map(|z| z.name.clone()),
    })
}
