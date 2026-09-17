// TYPE: Infrastructure
// ROLE: Módulo utilitario — agrupa helpers transversales a toda la app.
// RESPONSIBILITY: Un solo lugar para macros, tipos, config y helpers que
//                 simplifican el resto del código.

#[macro_use]
pub mod db;
pub mod env;
pub mod error;
#[macro_use]
pub mod routes;
pub mod types;
pub mod validate;
