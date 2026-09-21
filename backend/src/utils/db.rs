// TYPE: Functional
// ROLE: Alias utils para db — por compatibilidad, usa crate::db::query directo.
// RESPONSIBILITY: Re-exporta para que utils::db::query funcione (ya migrado a crate::db).
pub use crate::db::{execute, query, query_one, query_opt};
