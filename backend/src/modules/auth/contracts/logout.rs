//! Contrato de logout: no lleva body; la sesión sale del header Bearer.
//! La salida confirma la revocación.

use serde::Serialize;
use utoipa::ToSchema;

/// Sesión revocada: confirma que el token ya no sirve.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = LogoutOutput)]
pub struct Output {
    /// Siempre `true`: el logout es idempotente, revocar dos veces sigue siendo éxito.
    pub revoked: bool,
}
