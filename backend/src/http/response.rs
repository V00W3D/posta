// TYPE: Contract
// ROLE: Forma de las respuestas — un solo envoltorio en toda la API.
// RESPONSIBILITY: Response<T> para lo fallible, Data<T> para
//                  `{ "data": ... }`, Out<T> + ok() para el caso común.
// DEFINES: Response<T>, Data<T>, Out<T>, ok().

use axum::Json;
use serde::Serialize;

use crate::error::AppError;

/// Tipo de respuesta universal. Todos los handlers devuelven esto.
pub type Response<T> = Result<T, AppError>;

/// Wrapper genérico estándar para respuestas con payload `{ "data": ... }`.
#[derive(Debug, Clone, Serialize)]
pub struct Data<T> {
    pub data: T,
}

impl<T> Data<T> {
    pub fn new(data: T) -> Self {
        Self { data }
    }
}

/// El caso común compacto: `Out<Vec<X>>` en vez de
/// `Response<Json<Data<Vec<X>>>>`.
pub type Out<T> = Response<Json<Data<T>>>;

/// Envuelve el payload en Data<> + Json de una: `ok(data)`.
pub fn ok<T>(data: T) -> Out<T> {
    Ok(Json(Data::new(data)))
}
