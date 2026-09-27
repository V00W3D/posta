//! Controlador de voz: declara `POST /voz/transcribir` en el registro único.
//! Solo declara; exige sesión (la inferencia quema CPU y no se regala a
//! anónimos), pide WAV crudo y responde 200 con el texto.

use actix_web::{HttpRequest, web};

use crate::modules::voz::contracts::WAV_CT;
use crate::modules::voz::services;
use crate::utils::auth::AuthUser;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Valida que el Content-Type sea uno de los WAV aceptados.
fn chequear_ct(req: &HttpRequest) -> Result<(), AppError> {
    let ct = req
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_lowercase();
    if WAV_CT.contains(&ct.as_str()) {
        Ok(())
    } else {
        Err(AppError::Validation(
            "el cuerpo va como audio/wav".to_string(),
        ))
    }
}

/// Transcribe el WAV del portador y responde 200.
async fn handler(
    me: AuthUser,
    req: HttpRequest,
    cuerpo: web::Bytes,
) -> Result<actix_web::HttpResponse, AppError> {
    let _ = me;
    chequear_ct(&req)?;
    Ok(res::status(200).json(services::execute(cuerpo.to_vec()).await?))
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "TranscribirOutput",
        about: "Audio transcripto: texto más duración del WAV.",
        example: Some(r#"{"texto":"hola, vendo bici","duracion_secs":3.0}"#),
    },
    DocResponse {
        code: 401,
        schema: "ErrorEnvelope",
        about: "Falta el header `Authorization: Bearer <token>` o la sesión no está activa.",
        example: Some(r#"{"error":{"code":"UNAUTHORIZED","message":"Credenciales inválidas"}}"#),
    },
    DocResponse {
        code: 413,
        schema: "ErrorEnvelope",
        about: "El cuerpo supera los 10 MB.",
        example: Some(
            r#"{"error":{"code":"PAYLOAD_TOO_LARGE","message":"Cuerpo demasiado grande"}}"#,
        ),
    },
    DocResponse {
        code: 503,
        schema: "ErrorEnvelope",
        about: "La voz no está configurada en el servidor (falta `VOZ_MODEL`).",
        example: Some(r#"{"error":{"code":"UNAVAILABLE","message":"voz no configurada"}}"#),
    },
];

/// Arma la entrada de `POST /voz/transcribir`: exige sesión y responde 200.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Post,
            path: "/voz/transcribir",
            module: None,
            access: Access::Session,
            about: "Transcribe un audio WAV a texto",
            tag: "Voz",
            docs: Some(
                "Cuerpo en bytes WAV crudos (`Content-Type: audio/wav`, tope 10 MB y 120 s); transcribe con Whisper local en español. Exige sesión porque la inferencia consume CPU. Sin modelo configurado responde 503.",
            ),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::post().to(handler),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn acepta_solo_wav() {
        let ok = actix_web::test::TestRequest::post()
            .insert_header(("content-type", "audio/wav"))
            .to_http_request();
        assert!(chequear_ct(&ok).is_ok());
        let con_params = actix_web::test::TestRequest::post()
            .insert_header(("content-type", "audio/wav; charset=binary"))
            .to_http_request();
        assert!(chequear_ct(&con_params).is_ok());
        let mal = actix_web::test::TestRequest::post()
            .insert_header(("content-type", "application/json"))
            .to_http_request();
        assert!(chequear_ct(&mal).is_err());
        let sin = actix_web::test::TestRequest::post().to_http_request();
        assert!(chequear_ct(&sin).is_err());
    }
}
