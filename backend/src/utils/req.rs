// TYPE: Contract
// ROLE: Request estilo Express — req::Body, req::Params, req::Query.
// RESPONSIBILITY: Alias cortos sobre los extractores de actix. Nada más:
//                  el tipado lo pone el contrato (Input con validator).
// DEFINES: Body, Params, Query.

use actix_web::web;

/// Cuerpo JSON tipado: `req::Body<Input>`.
pub type Body<T> = web::Json<T>;
/// Parámetros de ruta tipados: `req::Params<Id>`.
pub type Params<T> = web::Path<T>;
/// Query string tipado: `req::Query<Filtro>`.
pub type Query<T> = web::Query<T>;
