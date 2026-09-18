// TYPE: Functional
// ROLE: Handler "desloguearse" — revoca la sesión actual.
// RESPONSIBILITY: Marcar su sesión como revocada. Cumple contracts/logout.rs.
// MAIN OPERATION: handler().

use crate::contracts::logout::{Logout, Output};
use crate::db::{Db, require_affected};
use crate::http::auth::AuthUser;
use crate::http::{Endpoint, Out, note, ok};

pub async fn handler(auth: AuthUser) -> Out<Output> {
    note(Logout::METHOD, Logout::PATH, &auth.user_id.to_string());
    require_affected(
        Db::sql("UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL")
            .bind(auth.session_id)
            .exec()
            .await?,
    )?;

    tracing::info!("logout: usuario {} revocó sesión {}", auth.user_id, auth.session_id);
    ok(Output { success: true })
}
