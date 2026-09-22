// TYPE: Functional
// ROLE: Carpeta utils — todo lo que simplifica código, sin ceremonia.
// RESPONSIBILITY: Re-exportar helpers vagos para que el código se lea como Express.
// DEFINES: response, db, config, server.

pub mod config;
pub mod db;
pub mod error_map;
pub mod handler;
pub mod logfmt;
pub mod response;
pub mod routes;
pub mod server;

pub use response::{send, status};
