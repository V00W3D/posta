// TYPE: Functional
// ROLE: Handler vago sin macros — handler(Contrato, service) con tipos inferidos.
// RESPONSIBILITY: Validar con validator, mapear errores vía error_map único, responder.
// MAIN OPERATION: handle().

use actix_web::{HttpResponse, web};
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::error::AppError;
use crate::utils::response;

// Sin macro: handler genérico que infiere Input/Output del contrato
pub async fn handle<C, F, Fut, I, O>(body: web::Json<I>, service: F) -> Result<HttpResponse, AppError>
where
    I: Validate + for<'de> Deserialize<'de>,
    O: Serialize,
    F: FnOnce(I) -> Fut,
    Fut: std::future::Future<Output = Result<O, AppError>>,
{
    let input = body.into_inner();
    input.validate().map_err(|e| AppError::Validation(e.to_string()))?;
    let out = service(input).await?;
    Ok(response::status(201).json(out))
}

// Para GET sin body
pub async fn handle_unit<F, Fut, O>(service: F) -> Result<HttpResponse, AppError>
where
    F: FnOnce() -> Fut,
    Fut: std::future::Future<Output = Result<O, AppError>>,
    O: Serialize,
{
    let out = service().await?;
    Ok(response::status(200).json(out))
}

// Helper para registrar rutas sin repetir: route::post("/register", handler(Register, service))
pub fn route_for<C>(path: &'static str) -> (&'static str, &'static str)
where
    C: crate::contracts::HasContract,
{
    (C::METHOD, C::PATH)
}

pub trait HasContract {
    const METHOD: &'static str;
    const PATH: &'static str;
    type Input: Validate + for<'de> Deserialize<'de>;
    type Output: Serialize;
}
