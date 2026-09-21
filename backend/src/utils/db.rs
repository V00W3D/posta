// TYPE: Functional
// ROLE: Alias para que utils::db::query funcione sin repetir.
// RESPONSIBILITY: Re-exporta db::query para uso via utils.

pub use crate::db::{execute, query, query_one, query_opt};
