//! Contrato de refresh: sin body (la cookie `posta_rt` lo trae) y salida con access nuevo.

use serde::Serialize;
use utoipa::ToSchema;

/// Access renovado por rotación del refresh (15 minutos, Bearer como el login).
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = RefreshOutput)]
pub struct Output {
    /// Nuevo token portador. Se exhibe una sola vez: en la base solo persiste su hash.
    pub token: String,
}
