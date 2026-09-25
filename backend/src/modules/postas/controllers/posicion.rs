//! Controlador de posición: declara `PATCH /postas/{id}/posicion`.
//! Solo declara; cualquiera logueado mueve cualquiera y responde 200.

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::contracts::posicion::Input;
use crate::modules::postas::services::posicion;
use crate::utils::auth::AuthUser;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Mueve el papelito y responde 200 con la posta actualizada.
async fn handler(
    me: AuthUser,
    id: web::Path<Uuid>,
    body: web::Json<Input>,
) -> Result<actix_web::HttpResponse, AppError> {
    let _ = me;
    let input = body.into_inner();
    <Input as validator::Validate>::validate(&input)?;
    Ok(res::status(200).json(posicion::execute(id.into_inner(), input).await?))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Posta",
        about: "Papelito movido (pos_x/pos_y actualizados).",
        example: None,
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>`.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 404,
        schema: "ErrorEnvelope",
        about: "No existe o ya no está visible (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `PATCH /postas/{id}/posicion`: sesión, 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Patch,
            path: "/postas/{id}/posicion",
            module: None,
            access: Access::Session,
            about: "Mueve el papelito en el tablero (cualquiera logueado)",
            tag: "Postas",
            docs: Some("El tablero es común: cualquiera logueado mueve cualquiera. Valida rango 0-5000 en cada eje."),
            request: Some("PosicionInput"),
            request_example: Some(r#"{"x":120,"y":80}"#),
            responses: RESPONSES,
        },
        web::patch().to(handler),
    )
}
