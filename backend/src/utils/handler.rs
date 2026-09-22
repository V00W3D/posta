// TYPE: Functional
// ROLE: Handler en 1 línea funcional — valida, ejecuta el service, responde.
// RESPONSIBILITY: Nada de ceremonia por endpoint: el handler de cada caso es
//                  una closure que delega acá. Sin macros.
// MAIN OPERATION: created() (201), ok() (200).

use actix_web::{HttpResponse, web};
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::utils::error::AppError;
use crate::utils::res;

// POST que crea: valida con validator (400 solo vía From), ejecuta, 201 con el Output.
pub async fn created<F, Fut, I, O>(body: web::Json<I>, service: F) -> Result<HttpResponse, AppError>
where
    I: Validate + for<'de> Deserialize<'de>,
    O: Serialize,
    F: FnOnce(I) -> Fut,
    Fut: std::future::Future<Output = Result<O, AppError>>,
{
    let input = body.into_inner();
    input.validate()?;
    Ok(res::status(201).json(service(input).await?))
}

// Caso con respuesta 200 (GET con service o POST sin creación).
pub async fn ok<F, Fut, I, O>(body: web::Json<I>, service: F) -> Result<HttpResponse, AppError>
where
    I: Validate + for<'de> Deserialize<'de>,
    O: Serialize,
    F: FnOnce(I) -> Fut,
    Fut: std::future::Future<Output = Result<O, AppError>>,
{
    let input = body.into_inner();
    input.validate()?;
    Ok(res::status(200).json(service(input).await?))
}
