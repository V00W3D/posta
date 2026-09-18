// TYPE: Functional
// ROLE: Capa web — contratos de endpoint. Todo lo HTTP nace acá.
// RESPONSIBILITY: Declarar Access/Endpoint/Contract/AuthContract.
//                  La maquinaria vive en los submódulos; este archivo solo
//                  dice QUÉ es cada endpoint. Reexporta lo público para
//                  paths cortos (`crate::http::Contract`).
// DEFINES: Access, Endpoint, Contract, AuthContract (+ reexports).

pub mod auth;
pub mod handler;
pub mod response;
pub mod routes;
pub mod trace;
pub mod validate;

pub use response::{Data, Out, Response, ok};
pub use routes::{mount_auth_contract, mount_contract, mount_plain};
pub use trace::{Show, note};
pub use validate::validate;
use serde::{Serialize, de::DeserializeOwned};
use validator::Validate;

use crate::http::auth::AuthUser;
use crate::error::AppError;

/// Quién puede llamar al endpoint. Nace con el contrato, no se pega después.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Access {
    /// Cualquiera, con o sin sesión.
    Public,
    /// Requiere sesión (extractor AuthUser en el handler).
    Session,
    /// Requiere sesión de rol admin (extractor AdminUser en el handler).
    Admin,
}

/// Todo endpoint declara método, ruta y acceso en un solo lugar.
/// Se cumple por construcción: Public no pide nada, Session exige
/// AuthUser, Admin exige AdminUser. El que lee el contrato sabe todo.
pub trait Endpoint: Send + Sync + 'static {
    const METHOD: &'static str;
    const PATH: &'static str;
    const ACCESS: Access;
}

/// Endpoint público con body JSON: register, login.
pub trait Contract: Endpoint {
    type I: DeserializeOwned + Validate + Serialize + Send + 'static;
    type O: Serialize + Send + 'static;
    const STATUS: u16 = 200;

    /// El negocio. Se implementa con `async fn`; el `+ Send` lo exige axum.
    fn call(input: Self::I) -> impl std::future::Future<Output = Result<Self::O, AppError>> + Send;
}

/// Endpoint autenticado con body JSON: create_posta.
pub trait AuthContract: Endpoint {
    type I: DeserializeOwned + Validate + Serialize + Send + 'static;
    type O: Serialize + Send + 'static;
    const STATUS: u16 = 200;

    fn call(
        auth: AuthUser,
        input: Self::I,
    ) -> impl std::future::Future<Output = Result<Self::O, AppError>> + Send;
}
