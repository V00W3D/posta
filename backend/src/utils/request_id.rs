//! Middleware de request-id: propaga `X-Request-Id` (usa el entrante si viene,
//! si no genera UUIDv4), lo devuelve en la respuesta y lo mete en un span de
//! tracing para que todos los logs del request lo incluyan.

use std::future::{Ready, ready};

use actix_web::dev::{Service, ServiceRequest, ServiceResponse, Transform, forward_ready};
use actix_web::{Error, HttpMessage};

/// Nombre del header que se propaga y devuelve.
pub const HEADER: &str = "x-request-id";

/// Middleware que genera/propaga `X-Request-Id` por request.
pub struct RequestId;

impl<S, B> Transform<S, ServiceRequest> for RequestId
where
    S: Service<ServiceRequest, Response = ServiceResponse<B>, Error = Error>,
    S::Future: 'static,
    B: 'static,
{
    type Response = ServiceResponse<B>;
    type Error = Error;
    type Transform = RequestIdMiddleware<S>;
    type InitError = ();
    type Future = Ready<Result<Self::Transform, Self::InitError>>;

    fn new_transform(&self, service: S) -> Self::Future {
        ready(Ok(RequestIdMiddleware { service }))
    }
}

/// Servicio interno: resuelve el id, lo guarda en extensiones y lo devuelve
/// en la respuesta; los logs del request viajan dentro del span con el id.
pub struct RequestIdMiddleware<S> {
    service: S,
}

impl<S, B> Service<ServiceRequest> for RequestIdMiddleware<S>
where
    S: Service<ServiceRequest, Response = ServiceResponse<B>, Error = Error>,
    S::Future: 'static,
    B: 'static,
{
    type Response = ServiceResponse<B>;
    type Error = Error;
    type Future =
        futures_util::future::LocalBoxFuture<'static, Result<Self::Response, Self::Error>>;

    forward_ready!(service);

    fn call(&self, req: ServiceRequest) -> Self::Future {
        let id = req
            .headers()
            .get(HEADER)
            .and_then(|v| v.to_str().ok())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty() && s.len() <= 128)
            .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
        // Método y path se copian antes de mover el request al servicio.
        let metodo = req.method().to_string();
        let ruta = req.path().to_string();
        req.extensions_mut().insert(RequestIdValue(id.clone()));
        let span = tracing::info_span!("request", request_id = %id);
        let fut = self.service.call(req);
        Box::pin(async move {
            let _guard = span.entered();
            let inicio = std::time::Instant::now();
            let mut res = fut.await?;
            let latencia_ms = inicio.elapsed().as_millis() as u64;
            let estado = res.status().as_u16();
            // RED mínimo vía logs estructurados: rate + errors + duration por
            // request, correlacionado por request_id del span. Sin PII.
            crate::utils::metricas::observar(estado, latencia_ms);
            tracing::info!(metodo = %metodo, ruta = %ruta, estado, latencia_ms, "request completado");
            res.response_mut().headers_mut().insert(
                actix_web::http::header::HeaderName::from_static("x-request-id"),
                actix_web::http::header::HeaderValue::from_str(&id).unwrap_or_else(|_| {
                    actix_web::http::header::HeaderValue::from_static("invalid")
                }),
            );
            Ok(res)
        })
    }
}

/// Id resuelto del request, disponible en extensiones para handlers que lo necesiten.
#[derive(Debug, Clone)]
pub struct RequestIdValue(pub String);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn header_constante_en_minuscula() {
        assert_eq!(HEADER, "x-request-id");
    }
}
