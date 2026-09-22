// TYPE: Functional
// ROLE: Carpeta utils — todo lo que simplifica código, sin ceremonia.
// RESPONSIBILITY: Helpers vagos para que el código se lea como Express.
// DEFINES: config, crypto, db, error, handler, logfmt, response, routes, server, sql.

pub mod config;
pub mod crypto;
pub mod db;
pub mod deal;
pub mod error;
pub mod handler;
pub mod logfmt;
pub mod req;
pub mod res;
pub mod routes;
pub mod server;
pub mod sql;

pub use res::{send, status};
