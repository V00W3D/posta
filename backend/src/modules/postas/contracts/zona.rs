//! Verificación de zona: el vecino manda un punto y la API dice si cae
//! dentro de alguna zona publicada.

use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use crate::utils::error::AppError;

/// Punto a verificar (`GET /zona/verificar?lat&lng`).
#[derive(Deserialize, Debug, Validate, ToSchema, IntoParams)]
#[schema(as = ZonaQuery)]
pub struct Query {
    /// Latitud del punto (-90 a 90).
    #[validate(range(min = -90.0, max = 90.0, message = "lat fuera de rango"))]
    pub lat: f64,
    /// Longitud del punto (-180 a 180).
    #[validate(range(min = -180.0, max = 180.0, message = "lng fuera de rango"))]
    pub lng: f64,
}

/// Resultado: si el punto cae dentro de una zona y cuál.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = VerificarZona)]
pub struct VerificarZona {
    /// `true` si el punto cae dentro de una zona publicada.
    pub dentro: bool,
    /// Nombre de la zona que contiene el punto, o null si está fuera.
    pub zona: Option<String>,
    /// Código corto de la zona (ej. `SMT`), o null si está fuera.
    pub code: Option<String>,
    /// País ISO-2 de la zona (ej. `AR`), o null si está fuera.
    pub country: Option<String>,
}

/// Zona del catálogo (`GET /zonas`).
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = Zona)]
pub struct Zona {
    /// Código corto estable (viaja en `VerificarZona.code`).
    pub code: String,
    /// Nombre de la zona.
    pub name: String,
    /// País ISO-2 de la zona (ej. `AR`).
    pub country: String,
}

impl crate::utils::db::FromRow for Zona {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        let mala = |c: &str| AppError::internal(format!("zona con columna rota: {c}"));
        Ok(Self {
            code: row.try_get("code").map_err(|_| mala("code"))?,
            name: row.try_get("name").map_err(|_| mala("name"))?,
            country: row.try_get("country").map_err(|_| mala("country"))?,
        })
    }
}
