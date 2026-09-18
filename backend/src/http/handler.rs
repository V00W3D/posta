// TYPE: Functional
// ROLE: Handlers manuales — el puente entre axum y los contratos.
// RESPONSIBILITY: Implementar Handler con futuro boxeado nombrado (la fn
//                  genérica no unifica con el Fut del blanket-impl de axum)
//                  y trazar cada request en dev.
// DEFINES: ContractHandler, AuthContractHandler, Traced.
//
// NOTA: futuro boxeado a propósito, ver explicación en el historial.

use std::marker::PhantomData;
use std::pin::Pin;

use axum::{
    Json,
    body::Body,
    extract::{FromRequest, FromRequestParts},
    handler::Handler,
    http::{Request, StatusCode},
    response::{IntoResponse, Response as HttpResponse},
};

use super::{AuthContract, Contract};
use super::response::Data;
use super::trace::{Tone, dev, j, line, ms, tone_for, tone_for_status};
use super::trace::Show;
use super::validate::validate;
use crate::http::auth::AuthUser;

fn status(code: u16) -> StatusCode {
    StatusCode::from_u16(code).unwrap_or(StatusCode::OK)
}

// ── Handler manual para Contract ──────────────────────────────────

pub struct ContractHandler<C>(PhantomData<C>);

impl<C> ContractHandler<C> {
    pub(super) fn new() -> Self {
        Self(PhantomData)
    }
}

impl<C> Clone for ContractHandler<C> {
    fn clone(&self) -> Self { *self }
}

impl<C> Copy for ContractHandler<C> {}

impl<C, S, M> Handler<(M, Json<C::I>), S> for ContractHandler<C>
where
    C: Contract,
    S: Send + Sync + 'static,
    Json<C::I>: FromRequest<S, M> + Send,
{
    type Future = Pin<Box<dyn Future<Output = HttpResponse> + Send>>;

    fn call(self, req: Request<Body>, state: S) -> Self::Future {
        Box::pin(async move {
            let t0 = std::time::Instant::now();
            let Json(input) = match Json::<C::I>::from_request(req, &state).await {
                Ok(v) => v,
                Err(rejection) => return rejection.into_response(),
            };
            if dev() {
                line(
                    Tone::Neutral,
                    format!("{} {} → input: {}", C::METHOD, C::PATH, j(&input)),
                );
            }
            if let Err(e) = validate(&input) {
                if dev() {
                    line(
                        Tone::Warn,
                        format!(
                            "{} {} → ESTADO: FALLO (validación: {e}) | Tiempo: {} ms",
                            C::METHOD,
                            C::PATH,
                            ms(t0)
                        ),
                    );
                }
                return e.into_response();
            }
            match C::call(input).await {
                Ok(out) => {
                    if dev() {
                        line(
                            Tone::Good,
                            format!("{} {} → output: {}", C::METHOD, C::PATH, j(&out)),
                        );
                        line(
                            Tone::Good,
                            format!(
                                "{} {} → ESTADO: EXITO | Tiempo: {} ms",
                                C::METHOD,
                                C::PATH,
                                ms(t0)
                            ),
                        );
                    }
                    (status(C::STATUS), Json(Data::new(out))).into_response()
                }
                Err(e) => {
                    if dev() {
                        line(
                            tone_for(&e),
                            format!(
                                "{} {} → ESTADO: FALLO ({e}) | Tiempo: {} ms",
                                C::METHOD,
                                C::PATH,
                                ms(t0)
                            ),
                        );
                    }
                    e.into_response()
                }
            }
        })
    }
}

// ── Handler manual para AuthContract ──────────────────────────────

pub struct AuthContractHandler<C>(PhantomData<C>);

impl<C> AuthContractHandler<C> {
    pub(super) fn new() -> Self {
        Self(PhantomData)
    }
}

impl<C> Clone for AuthContractHandler<C> {
    fn clone(&self) -> Self { *self }
}

impl<C> Copy for AuthContractHandler<C> {}

impl<C, S, M> Handler<(M, AuthUser, Json<C::I>), S> for AuthContractHandler<C>
where
    C: AuthContract,
    S: Send + Sync + 'static,
    Json<C::I>: FromRequest<S, M> + Send,
{
    type Future = Pin<Box<dyn Future<Output = HttpResponse> + Send>>;

    fn call(self, req: Request<Body>, state: S) -> Self::Future {
        Box::pin(async move {
            let t0 = std::time::Instant::now();
            let (mut parts, body) = req.into_parts();
            let auth = match AuthUser::from_request_parts(&mut parts, &state).await {
                Ok(auth) => auth,
                Err(rejection) => return rejection.into_response(),
            };
            let req = Request::from_parts(parts, body);
            let Json(input) = match Json::<C::I>::from_request(req, &state).await {
                Ok(v) => v,
                Err(rejection) => return rejection.into_response(),
            };
            if dev() {
                line(
                    Tone::Neutral,
                    format!("{} {} → input: {}", C::METHOD, C::PATH, j(&input)),
                );
            }
            if let Err(e) = validate(&input) {
                if dev() {
                    line(
                        Tone::Warn,
                        format!(
                            "{} {} → ESTADO: FALLO (validación: {e}) | Tiempo: {} ms",
                            C::METHOD,
                            C::PATH,
                            ms(t0)
                        ),
                    );
                }
                return e.into_response();
            }
            match C::call(auth, input).await {
                Ok(out) => {
                    if dev() {
                        line(
                            Tone::Good,
                            format!("{} {} → output: {}", C::METHOD, C::PATH, j(&out)),
                        );
                        line(
                            Tone::Good,
                            format!(
                                "{} {} → ESTADO: EXITO | Tiempo: {} ms",
                                C::METHOD,
                                C::PATH,
                                ms(t0)
                            ),
                        );
                    }
                    (status(C::STATUS), Json(Data::new(out))).into_response()
                }
                Err(e) => {
                    if dev() {
                        line(
                            tone_for(&e),
                            format!(
                                "{} {} → ESTADO: FALLO ({e}) | Tiempo: {} ms",
                                C::METHOD,
                                C::PATH,
                                ms(t0)
                            ),
                        );
                    }
                    e.into_response()
                }
            }
        })
    }
}

// ── Wrapper con traza para handlers planos ────────────────────────

/// Envuelve un handler plano y lo traza: inicio, output (o `Output:-`),
/// ESTADO por código HTTP y Tiempo. El handler no toca nada de esto.
#[derive(Clone, Copy)]
pub struct Traced<H> {
    method: &'static str,
    path: &'static str,
    show: Show,
    inner: H,
}

impl<H> Traced<H> {
    pub(super) fn new(method: &'static str, path: &'static str, show: Show, inner: H) -> Self {
        Self { method, path, show, inner }
    }
}

impl<H, T, S> Handler<T, S> for Traced<H>
where
    H: Handler<T, S>,
    S: Send + 'static,
{
    type Future = Pin<Box<dyn Future<Output = HttpResponse> + Send>>;

    fn call(self, req: Request<Body>, state: S) -> Self::Future {
        Box::pin(async move {
            let t0 = std::time::Instant::now();
            if dev() {
                line(
                    Tone::Neutral,
                    format!("{} {} → inicio", self.method, self.path),
                );
            }
            let res = self.inner.call(req, state).await;
            if !dev() {
                return res;
            }
            let (tone, estado) = tone_for_status(res.status());
            match self.show {
                Show::Hidden => {
                    line(tone, format!("{} {} → output: -", self.method, self.path));
                    line(
                        tone,
                        format!(
                            "{} {} → ESTADO: {estado} | Tiempo: {} ms",
                            self.method,
                            self.path,
                            ms(t0)
                        ),
                    );
                    res
                }
                Show::Full => {
                    let (parts, body) = res.into_parts();
                    match axum::body::to_bytes(body, 512 * 1024).await {
                        Ok(bytes) => {
                            line(
                                tone,
                                format!(
                                    "{} {} → output: {}",
                                    self.method,
                                    self.path,
                                    String::from_utf8_lossy(&bytes)
                                ),
                            );
                            line(
                                tone,
                                format!(
                                    "{} {} → ESTADO: {estado} | Tiempo: {} ms",
                                    self.method,
                                    self.path,
                                    ms(t0)
                                ),
                            );
                            HttpResponse::from_parts(parts, Body::from(bytes))
                        }
                        Err(_) => {
                            line(
                                Tone::Warn,
                                format!(
                                    "{} {} → output: (muy grande o ilegible, se devuelve igual)",
                                    self.method, self.path
                                ),
                            );
                            line(
                                tone,
                                format!(
                                    "{} {} → ESTADO: {estado} | Tiempo: {} ms",
                                    self.method,
                                    self.path,
                                    ms(t0)
                                ),
                            );
                            HttpResponse::from_parts(parts, Body::empty())
                        }
                    }
                }
            }
        })
    }
}
