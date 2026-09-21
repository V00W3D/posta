// TYPE: Contract
// ROLE: Http stubs — se migra a actix caso por caso.

pub enum Access { Public, Session, Admin }
pub trait Endpoint {
    const METHOD: &'static str;
    const PATH: &'static str;
    const ACCESS: Access;
}
pub trait Contract: Endpoint {
    type I;
    type O;
    const STATUS: u16 = 200;
    fn call(input: Self::I) -> impl std::future::Future<Output = Result<Self::O, crate::error::AppError>> + Send { async { Err(crate::error::AppError::Internal("stub".into())) } }
}
pub trait AuthContract: Endpoint {
    type I;
    type O;
    const STATUS: u16 = 200;
    fn call(auth: crate::http::auth::AuthUser, input: Self::I) -> impl std::future::Future<Output = Result<Self::O, crate::error::AppError>> + Send { async { Err(crate::error::AppError::Internal("stub".into())) } }
}
pub mod auth {
    pub struct AuthUser;
}
