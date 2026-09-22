// TYPE: Functional
// ROLE: Respuestas Express sin json! — solo objetos Rust.
// RESPONSIBILITY: res::status(200).json(obj) donde obj es tu struct/contrato.
// MAIN OPERATION: status().json() / send().

use actix_web::HttpResponse;
use serde::Serialize;

pub struct Res;

impl Res {
    pub fn status(code: u16) -> ResBuilder {
        ResBuilder { code }
    }
    pub fn send(msg: impl Into<String>) -> HttpResponse {
        HttpResponse::Ok().body(msg.into())
    }
}

pub struct ResBuilder {
    code: u16,
}

impl ResBuilder {
    // obj es tu struct Rust (contrato Output), se serializa solo — sin json!
    pub fn json<T: Serialize>(self, obj: T) -> HttpResponse {
        HttpResponse::build(
            actix_web::http::StatusCode::from_u16(self.code).unwrap_or(actix_web::http::StatusCode::OK),
        )
        .json(obj)
    }
    pub fn send(self, msg: impl Into<String>) -> HttpResponse {
        HttpResponse::build(
            actix_web::http::StatusCode::from_u16(self.code).unwrap_or(actix_web::http::StatusCode::OK),
        )
        .body(msg.into())
    }
}

pub fn status(code: u16) -> ResBuilder {
    Res::status(code)
}
pub fn send(msg: impl Into<String>) -> HttpResponse {
    Res::send(msg)
}
