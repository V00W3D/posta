// TYPE: Functional
// ROLE: Handler HTTP Register — interceptor fino.
// RESPONSIBILITY: Validar input, llamar al service y responder con objeto Rust.
// MAIN OPERATION: handle().

use actix_web::{HttpResponse, web};
use validator::Validate;

use crate::error::AppError;
use crate::modules::auth::contracts::register::Input;
use crate::modules::auth::services::register::execute;
use crate::utils::response;

pub async fn handle(body: web::Json<Input>) -> Result<HttpResponse, AppError> {
    let input = body.into_inner();
    input.validate().map_err(|e| AppError::Validation(e.to_string()))?;
    let out = execute(input).await?;
    Ok(response::status(201).json(out))
}
