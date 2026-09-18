// TYPE: Functional
// ROLE: Handler "ver catálogo" — GET /categorias público.
// RESPONSIBILITY: Servir el catálogo (única fuente de verdad del dominio).
//                  Sin input: cero líneas de logging acá, todo en el mount.
//                  Cumple contracts/categories.rs.
// MAIN OPERATION: handler().

use crate::contracts::categories::CategoryOut;
use crate::db::Db;
use crate::http::{Out, ok};

pub async fn handler() -> Out<Vec<CategoryOut>> {
    ok(Db::sql(
        "SELECT id, slug, label_es, label_en, accent_hex, icon, sort_order FROM categorias WHERE active = TRUE ORDER BY sort_order",
    )
    .many()
    .await?)
}
