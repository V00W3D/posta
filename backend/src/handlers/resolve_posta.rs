// TYPE: Functional
// ROLE: Handler "resolver posta" — la marca como resuelta.
// RESPONSIBILITY: Solo autor o regla claim; resuelta ya → 200 sin pisar
//                  resolved_by (COALESCE); resto → 404 sin oráculo.
//                  Cumple contracts/resolve_posta.rs.
// MAIN OPERATION: handler().

use axum::extract::Path;

use crate::contracts::resolve_posta::ResolvePosta;
use crate::db::{Db, require_affected};
use crate::http::auth::AuthUser;
use crate::http::{Endpoint, Out, note, ok};
use crate::repositories::{PostaOut, SELECT_TABLE, parse_uuid, read_posta};

pub async fn handler(
    auth: AuthUser,
    Path(id_raw): Path<String>,
) -> Out<PostaOut> {
    note(
        ResolvePosta::METHOD,
        ResolvePosta::PATH,
        &format!("id: {id_raw} user: {}", auth.user_id),
    );
    let id = parse_uuid(&id_raw)?;

    require_affected(
        Db::sql("UPDATE postas SET resolved = TRUE, resolved_by = COALESCE(resolved_by, $2) WHERE id = $1 AND deleted = FALSE AND expires_at > now() AND (author_id = $2 OR regla_resolucion = 'claim')")
            .bind(id)
            .bind(auth.user_id)
            .exec()
            .await?,
    )?;

    ok(read_posta(id, SELECT_TABLE, "p.id").await?)
}
