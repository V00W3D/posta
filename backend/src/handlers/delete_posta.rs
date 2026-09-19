// TYPE: Functional
// ROLE: Handler "borrar posta" — baja blanda solo del propio autor.
// RESPONSIBILITY: 204 si ok. 404 si no existe, inactiva, resuelta o ajena
//                  (no se distingue ajenidad de inexistencia: sin oráculo).
//                  Cumple contracts/delete_posta.rs.
// MAIN OPERATION: handler().

use axum::{extract::Path, http::StatusCode};

use crate::contracts::delete_posta::DeletePosta;
use crate::db::{Db, require_affected};
use crate::http::auth::AuthUser;
use crate::http::{Endpoint, Response, note};
use crate::repositories::parse_uuid;

pub async fn handler(
    auth: AuthUser,
    Path(id_raw): Path<String>,
) -> Response<StatusCode> {
    note(DeletePosta::METHOD, DeletePosta::PATH, &id_raw);
    require_affected(
        Db::sql("UPDATE postas SET deleted_at = now() WHERE id = $1 AND author_id = $2 AND deleted = FALSE AND resolved = FALSE AND expires_at > now()")
            .bind(parse_uuid(&id_raw)?)
            .bind(auth.user_id)
            .exec()
            .await?,
    )?;
    Ok(StatusCode::NO_CONTENT)
}
