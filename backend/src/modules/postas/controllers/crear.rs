//! Controlador de alta: declara `POST /postas` en el registro único.
//! Solo declara; exige sesión, valida el contrato, publica y responde 201.
//! El autor sale del extractor `AuthUser`, no del body.
//! Idempotencia optativa: si el cliente manda `Idempotency-Key: <uuid v4>`,
//! la primera creación guarda (user, key) → (201 + body + Location) en
//! memoria 24h y los reintentos con la misma key reusan esa respuesta sin
//! crear otra posta (una sola instancia; ver `utils::idempotencia`).

use actix_web::{HttpRequest, web};

use crate::modules::postas::contracts::CrearInput;
use crate::modules::postas::services::crear;
use crate::utils::auth::AuthUser;
use crate::utils::db::Id;
use crate::utils::error::AppError;
use crate::utils::idempotencia;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Publica una posta del portador y responde 201 con `Location: /postas/{id}`.
/// Con `Idempotency-Key` válida reusa la respuesta guardada (mismo 201, body
/// y Location); con formato inválido falla 400; sin header crea normal.
/// El cuerpo no cambia: el header es aditivo.
async fn handler(
    me: AuthUser,
    req: HttpRequest,
    b: web::Json<CrearInput>,
) -> Result<actix_web::HttpResponse, AppError> {
    let key = idempotencia::normalizar(
        req.headers()
            .get("Idempotency-Key")
            .and_then(|v| v.to_str().ok()),
    )?;
    if let Some(ref k) = key
        && let Some((cuerpo, location)) = idempotencia::buscar(&me.user_id, k)
    {
        return Ok(
            actix_web::HttpResponse::build(actix_web::http::StatusCode::CREATED)
                .insert_header((actix_web::http::header::LOCATION, location))
                .content_type("application/json")
                .body(cuerpo),
        );
    }
    let input = b.into_inner();
    <CrearInput as validator::Validate>::validate(&input)?;
    let out = crear::execute(Id::new(me.user_id), input).await?;
    let location = format!("/postas/{}", out.id);
    let cuerpo = serde_json::to_string(&out)
        .map_err(|e| AppError::internal(format!("serializar posta: {e}")))?;
    if let Some(k) = key {
        idempotencia::guardar(&me.user_id, &k, cuerpo.clone(), location.clone());
        return Ok(
            actix_web::HttpResponse::build(actix_web::http::StatusCode::CREATED)
                .insert_header((actix_web::http::header::LOCATION, location))
                .content_type("application/json")
                .body(cuerpo),
        );
    }
    let mut res = res::status(201).json(out);
    res.headers_mut().insert(
        actix_web::http::header::LOCATION,
        location
            .parse()
            .map_err(|e| AppError::internal(format!("location: {e}")))?,
    );
    Ok(res)
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 201,
        schema: "Posta",
        about: "Posta publicada, en formato de feed.",
        example: Some(
            r#"{"id":"123e4567-e89b-12d3-a456-426614174000","author_id":"123e4567-e89b-12d3-a456-426614174001","author_username":"juan_perez","categoria":"venta_oferta","titulo":"Vendo bici","cuerpo":"","tag":null,"lat":null,"lng":null,"zone":null,"regla_resolucion":"expira","resolved":false,"created_at":"2026-09-24T12:00:00Z","expires_at":"2026-10-24T12:00:00Z","items":[]}"#,
        ),
    },
    DocResponse {
        code: 400,
        schema: "ErrorEnvelope",
        about: "El header `Idempotency-Key` trae un valor que no es uuid v4.",
        example: Some(
            r#"{"error":{"code":"VALIDATION","message":"Datos inválidos: Idempotency-Key inválida: mandá un uuid v4"}}"#,
        ),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
];

/// Arma la entrada de `POST /postas`: exige sesión, publica y responde 201.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/postas",
            module: None,
            access: Access::Session,
            about: "Publica una posta",
            tag: "Postas",
            docs: Some(
                "Valida título 3–120, cuerpo hasta 2000, lat/lng juntos o ausentes y categoría del catálogo; la autoría es la del token portador. Header opcional `Idempotency-Key: <uuid v4>`: el primer alta guarda (usuario, key) → (201 + body + Location) en memoria 24h y los reintentos con la misma key reusan esa respuesta sin crear otra posta (una sola instancia; multi-instancia puede duplicar). Formato inválido → 400; misma key de otro usuario crea normal; sin header el comportamiento no cambia.",
            ),
            request: Some("PostaInput"),
            request_example: Some(
                r#"{
  "categoria": "venta_oferta",
  "titulo": "Vendo bici",
  "cuerpo": "Rodado 29, poco uso",
  "regla_resolucion": "claim"
}"#,
            ),
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}
