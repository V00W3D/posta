//! Controladores del motor conversacional: declaran las cuatro rutas de
//! borradores en el registro único. Solo declaran; exigen sesión, delegan
//! al service y responden. El autor sale del extractor `AuthUser`, no del body.

use actix_web::web;
use uuid::Uuid;

use crate::modules::borradores::contracts::TurnoInput;
use crate::modules::borradores::services;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Abre un borrador con el primer texto y responde 201 con `Location: /borradores/{id}`.
/// El cuerpo no cambia: el header es aditivo.
async fn crear_handler(
    me: AuthUser,
    b: web::Json<TurnoInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <TurnoInput as validator::Validate>::validate(&input)?;
    let out = services::crear(Id::new(me.user_id), input.texto).await?;
    let location = format!("/borradores/{}", out.borrador_id);
    let mut res = res::status(201).json(out);
    res.headers_mut().insert(
        actix_web::http::header::LOCATION,
        location
            .parse()
            .map_err(|e| AppError::internal(format!("location: {e}")))?,
    );
    Ok(res)
}

/// Suma un turno al borrador y responde 200 con la previa actualizada.
async fn turno_handler(
    me: AuthUser,
    id: web::Path<Uuid>,
    b: web::Json<TurnoInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let input = b.into_inner();
    <TurnoInput as validator::Validate>::validate(&input)?;
    Ok(res::status(200)
        .json(services::turno(Id::new(me.user_id), id.into_inner(), input.texto).await?))
}

/// Publica el borrador como posta y responde 201 con `Location: /postas/{id}`.
/// El cuerpo no cambia: el header es aditivo.
async fn publicar_handler(
    me: AuthUser,
    id: web::Path<Uuid>,
) -> Result<actix_web::HttpResponse, AppError> {
    let out = services::publicar(Id::new(me.user_id), id.into_inner()).await?;
    let location = format!("/postas/{}", out.id);
    let mut res = res::status(201).json(out);
    res.headers_mut().insert(
        actix_web::http::header::LOCATION,
        location
            .parse()
            .map_err(|e| AppError::internal(format!("location: {e}")))?,
    );
    Ok(res)
}

/// Descarta el borrador y responde 200.
async fn descartar_handler(
    me: AuthUser,
    id: web::Path<Uuid>,
) -> Result<actix_web::HttpResponse, AppError> {
    Ok(res::status(200).json(services::descartar(Id::new(me.user_id), id.into_inner()).await?))
}

const SESION_401: DocResponse = DocResponse {
    code: 401,
    schema: "ErrorEnvelope",
    about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
    example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
};

const NO_ENCONTRADO_404: DocResponse = DocResponse {
    code: 404,
    schema: "ErrorEnvelope",
    about: "El borrador no existe, no es del autor o ya no está pendiente (no se dice cuál).",
    example: Some(r#"{"error":{"code":"NOT_FOUND","message":"No encontrado"}}"#),
};

const CREAR_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "BorradorOutput",
        about: "Borrador abierto con la primera respuesta del agente.",
        example: Some(
            r#"{"borrador_id":"123e4567-e89b-12d3-a456-426614174000","respuesta":"¿A cuánto la vendés? Pasame el precio.","vista_previa":{"titulo":"Vendo bici","cuerpo":"Vendo bici","categoria":"venta_oferta","items":{},"faltante":["precio","moneda"]},"completa":false}"#,
        ),
    },
    SESION_401,
];

const TURNO_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "BorradorOutput",
        about: "Turno sumado; previa actualizada con lo que falta.",
        example: None,
    },
    SESION_401,
    NO_ENCONTRADO_404,
];

const PUBLICAR_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "Posta",
        about: "Posta publicada desde el borrador (queda marcado aprobado). Idempotente: si ya estaba publicado devuelve la misma posta sin crear otra.",
        example: None,
    },
    SESION_401,
    NO_ENCONTRADO_404,
];

const DESCARTAR_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "BorradorDescarte",
        about: "Borrador descartado.",
        example: Some(
            r#"{"borrador_id":"123e4567-e89b-12d3-a456-426614174000","estado":"descartado"}"#,
        ),
    },
    SESION_401,
    NO_ENCONTRADO_404,
];

/// Arma la entrada de `POST /borradores`: exige sesión, abre y responde 201.
pub fn crear_route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/borradores",
            module: None,
            access: Access::Session,
            about: "Abre un borrador con el primer texto",
            tag: "Borradores",
            docs: Some(
                "Detecta la categoría por keywords, junta slots verbatim y pregunta lo primero que falta según la plantilla. Sin LLM: reglas deterministas.",
            ),
            request: Some("BorradorTurnoInput"),
            request_example: Some(r#"{"texto": "Vendo bici rodado 29 en Villa Luján"}"#),
            responses: CREAR_RESPONSES,
        },
        web::post().to(crear_handler),
    )
}

/// Arma la entrada de `POST /borradores/{id}/turno`: suma un turno, 200.
pub fn turno_route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/borradores/{id}/turno",
            module: None,
            access: Access::Session,
            about: "Suma un turno al borrador",
            tag: "Borradores",
            docs: Some(
                "Guarda el mensaje del vecino y la respuesta del agente con position correlativo. Ante ambigüedad pregunta, no corrige.",
            ),
            request: Some("BorradorTurnoInput"),
            request_example: Some(r#"{"texto": "A 150000 pesos"}"#),
            responses: TURNO_RESPONSES,
        },
        web::post().to(turno_handler),
    )
}

/// Arma la entrada de `POST /borradores/{id}/publicar`: publica, 201.
pub fn publicar_route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/borradores/{id}/publicar",
            module: None,
            access: Access::Session,
            about: "Publica el borrador como posta",
            tag: "Borradores",
            docs: Some(
                "Reutiliza la lógica del alta de postas y marca el borrador aprobado. Falla con 400 si todavía falta algo (ver `faltante`). Idempotente: repetirlo devuelve la posta ya creada.",
            ),
            request: None,
            request_example: None,
            responses: PUBLICAR_RESPONSES,
        },
        web::post().to(publicar_handler),
    )
}

/// Arma la entrada de `DELETE /borradores/{id}`: descarta, 200.
pub fn descartar_route() -> Entry {
    (
        RouteSpec {
            method: Method::Delete,
            path: "/borradores/{id}",
            module: None,
            access: Access::Session,
            about: "Descarta un borrador",
            tag: "Borradores",
            docs: Some("Marca el borrador pendiente del autor como descartado."),
            request: None,
            request_example: None,
            responses: DESCARTAR_RESPONSES,
        },
        web::delete().to(descartar_handler),
    )
}
