use actix_web::HttpResponse;
use serde::Serialize;

/// Punto de entrada estilo Express: `res::status(200).json(obj)`.
pub struct ResBuilder {
    code: u16,
}

/// Arma una respuesta con el código dado, estilo Express.
pub fn status(code: u16) -> ResBuilder {
    ResBuilder { code }
}

impl ResBuilder {
    /// Serializa un struct del contrato como JSON con el código guardado.
    pub fn json<T: Serialize>(self, obj: T) -> HttpResponse {
        HttpResponse::build(
            actix_web::http::StatusCode::from_u16(self.code)
                .unwrap_or(actix_web::http::StatusCode::OK),
        )
        .json(obj)
    }
    /// Responde texto plano con el código guardado.
    pub fn send(self, msg: impl Into<String>) -> HttpResponse {
        HttpResponse::build(
            actix_web::http::StatusCode::from_u16(self.code)
                .unwrap_or(actix_web::http::StatusCode::OK),
        )
        .body(msg.into())
    }
}
