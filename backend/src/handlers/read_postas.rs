// TYPE: Functional
// ROLE: Handlers "leer postas" — GET lista + GET una, públicas.
// RESPONSIBILITY: Listar activas (búsqueda/filtros) y detalle por id.
//                  Cumple contracts/read_postas.rs.
// MAIN OPERATION: list() y find().

use axum::extract::{Path, Query};
use sqlx::QueryBuilder;

use crate::contracts::read_postas::{FindPosta, ListPostas, Params};
use crate::db::pool;
use crate::http::{Endpoint, Out, note, ok};
use crate::repositories::{PostaOut, SELECT_ACTIVE, parse_uuid, read_posta};

pub async fn listar(Query(q): Query<Params>) -> Out<Vec<PostaOut>> {
    note(
        ListPostas::METHOD,
        ListPostas::PATH,
        &format!("q={:?} zone={:?} categoria={:?}", q.q, q.zone, q.categoria),
    );
    let mut qb = QueryBuilder::<sqlx::Postgres>::new("SELECT ");
    qb.push(SELECT_ACTIVE);
    let mut with_where = false;

    if let Some(search) = q.q.as_deref().filter(|s| !s.trim().is_empty()) {
        qb.push(if with_where { " AND " } else { " WHERE " })
            .push("(titulo ILIKE ")
            .push_bind(format!("%{search}%"))
            .push(" OR cuerpo ILIKE ")
            .push_bind(format!("%{search}%"))
            .push(")");
        with_where = true;
    }

    if let Some(zone) = q.zone {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("zone = ").push_bind(zone);
        with_where = true;
    }

    if let Some(categoria) = q.categoria {
        qb.push(if with_where { " AND " } else { " WHERE " }).push("categoria = ").push_bind(categoria);
    }

    qb.push(" ORDER BY created_at DESC LIMIT 50");
    let data: Vec<PostaOut> =
        qb.build_query_as::<PostaOut>().fetch_all(pool()).await?;
    ok(data)
}

pub async fn buscar(Path(id_raw): Path<String>) -> Out<PostaOut> {
    note(FindPosta::METHOD, FindPosta::PATH, &id_raw);
    ok(read_posta(parse_uuid(&id_raw)?, SELECT_ACTIVE, "id").await?)
}
