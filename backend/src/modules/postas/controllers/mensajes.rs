//! Controlador del chat: `GET` y `POST /postas/{id}/mensajes`.
//! Solo declara; escribe cualquier logueado en posta visible y responde
//! 200 (lista) o 201 (alta con detecciones del lector).

use actix_web::web;
use uuid::Uuid;

use crate::modules::postas::contracts::mensajes::CrearMensajeInput;
use crate::modules::postas::services::mensajes;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Lista los mensajes en orden cronológico y responde 200.
async fn listar_handler(
    _me: AuthUser,
    id: web::Path<Uuid>,
) -> Result<actix_web::HttpResponse, AppError> {
    Ok(res::status(200).json(mensajes::listar(id.into_inner()).await?))
}

/// Guarda el mensaje, corre el lector y responde 201 con detecciones.
async fn crear_handler(
    me: AuthUser,
    id: web::Path<Uuid>,
    b: web::Json<CrearMensajeInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <CrearMensajeInput as validator::Validate>::validate(&input)?;
    Ok(res::status(201).json(mensajes::crear(id.into_inner(), Id::new(me.user_id), input).await?))
}

const LISTAR_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "PostaMensaje",
        about: "Mensajes en orden cronológico (vacío si nadie escribió).",
        example: Some(
            r#"[{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","cuerpo":"nos vemos mañana","created_at":"2026-09-24T12:00:00Z"}]"#,
        ),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 404,
        schema: "ErrorEnvelope",
        about: "La posta no existe o está borrada (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

const CREAR_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "CrearMensajeOutput",
        about: "Mensaje guardado más detecciones del lector (solo propuestas).",
        example: Some(
            r#"{"mensaje":{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","cuerpo":"nos vemos mañana","created_at":"2026-09-24T12:00:00Z"},"detecciones":[{"tipo":"acuerdo","resumen":"acuerdo de encuentro","accion":"fijar_encuentro"}]}"#,
        ),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 404,
        schema: "ErrorEnvelope",
        about: "La posta no existe o está borrada (no se dice cuál).",
        example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
    },
];

/// Arma la entrada de `GET /postas/{id}/mensajes`: sesión, 200.
pub fn listar_route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/postas/{id}/mensajes",
            module: None,
            access: Access::Session,
            about: "Lista el chat de la posta en orden cronológico",
            tag: "Postas",
            docs: Some(
                "Cualquier logueado en posta visible (no borrada, vigente). Inexistente o borrada es 404 sin oráculo.",
            ),
            request: None,
            request_example: None,
            responses: LISTAR_RESPONSES,
        },
        web::get().to(listar_handler),
    )
}

/// Arma la entrada de `POST /postas/{id}/mensajes`: sesión, 201 con lector.
pub fn crear_route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/postas/{id}/mensajes",
            module: None,
            access: Access::Session,
            about: "Escribe en el chat de la posta (con lector IA)",
            tag: "Postas",
            docs: Some(
                "Cualquier logueado en posta visible puede escribir (decisión documentada: el chat es vecinal, no solo del autor). El lector propone `fijar_encuentro` / `proponer_cierre` / `registrar_cancelacion` sin ejecutar nada solo.",
            ),
            request: Some("CrearMensajeInput"),
            request_example: Some(r#"{"cuerpo": "nos vemos mañana a las 18"}"#),
            responses: CREAR_RESPONSES,
        },
        web::post().to(crear_handler),
    )
}
