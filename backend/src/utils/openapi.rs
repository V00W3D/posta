use actix_web::{HttpResponse, web};
use utoipa::openapi::path::Operation;
use utoipa::openapi::request_body::RequestBody;
use utoipa::openapi::response::Response;
use utoipa::openapi::schema::ComponentsBuilder;
use utoipa::openapi::{Content, Info, OpenApi, Paths, Ref, Responses, Tag};

use crate::modules::admin::contracts::{CambiarRolInput, UserRow as AdminUserRow};
use crate::modules::auth::contracts::refresh::Output as RefreshOutput;
use crate::modules::auth::contracts::{
    ConfirmInput as VerifyConfirmInput, ConfirmOutput as VerifyConfirmOutput,
    Input as RegisterInput, LoginInput, LoginOutput, LogoutOutput, Output as RegisterOutput,
    RecoveryRequestInput, RecoveryRequestOutput, RecoveryResetInput, RecoveryResetOutput,
    RequestInput as VerifyRequestInput, RequestOutput as VerifyRequestOutput,
};
use crate::modules::borradores::contracts::{
    BorradorOutput, DescarteOutput, TurnoInput as BorradorTurnoInput,
    VistaPrevia as BorradorVistaPrevia,
};
use crate::modules::health::{DbHealth, Health, Live};
use crate::modules::postas::contracts::crear::PostaItemInput;
use crate::modules::postas::contracts::{
    Categoria, CrearInput as PostaInput, CrearMensajeInput, CrearMensajeOutput, Deteccion,
    EditarInput as EditarPostaInput, EncuentroInput, Plantilla, PlantillaItem, PosicionInput,
    Posta, PostaItem, PostaMensaje, VerificarZona, Zona,
};
use crate::modules::voz::contracts::TranscribirOutput;
use crate::utils::error::{ErrorDetail, ErrorEnvelope};
use crate::utils::routes::{RouteSpec, all_routes};

/// Presentación de la API para la spec (markdown, la renderiza Scalar).
/// Solo afirma lo que el código hace: endpoints públicos, sobre de error y
/// salud en objeto plano.
const INFO_DESCRIPTION: &str = "API de **Posta**, la cartelera hiperlocal: los vecinos publican *postas* (lo que venden, buscan, encontraron o quieren avisar).\n\n* `POST /register` crea la cuenta sin sesión; `POST /login` abre access de 15 min + refresh en cookie (username o email más clave); `POST /auth/refresh` rota el par; `POST /logout` revoca y limpia la cookie; `POST /verify/...` verifica email y teléfono con un código de 6 dígitos (canales de mentira: van al log, no hay SMTP/SMS real).\n* Los errores responden `{ \"error\": { \"code\", \"message\" } }`: `code` es máquina (`VALIDATION`, `CONFLICT`, ...) y `message` es para mostrar.\n* La salud se separa en liveness (`GET /`, 200 siempre sin tocar la base: para saber si el proceso está vivo) y readiness (`GET /lista`, 200/503 según la base: para saber si atiende tráfico). Ambas son objetos planos a propósito: los monitores no desenvuelven formatos.";

/// Parsea un ejemplo JSON de la doc; si se pudrió, devuelve `None` en vez de
/// voltear el arranque (el test `doc_completa` avisa en CI).
fn json_example(ex: Option<&'static str>) -> Option<serde_json::Value> {
    ex.and_then(|s| serde_json::from_str(s).ok())
}

/// Arma la spec OpenAPI desde las fichas dadas: cada spec no-HEAD aporta su
/// operación con explicación larga, body con ejemplo y respuestas con
/// explicación y ejemplo propios. Los schemas se registran una sola vez acá,
/// por nombre. Los ejemplos son literales JSON y se validan en tests.
pub fn openapi_desde(specs: &[RouteSpec]) -> OpenApi {
    let mut paths = Paths::new();
    for spec in specs {
        let Some(method) = spec.method.http_method() else {
            continue;
        };
        let mut op = Operation::new();
        op.summary = Some(spec.about.to_string());
        op.description = spec.docs.map(|d| d.to_string());
        op.tags = Some(vec![spec.tag.to_string()]);
        if let Some(req) = spec.request {
            let mut content = Content::new(Some(Ref::from_schema_name(req)));
            content.example = json_example(spec.request_example);
            let mut body = RequestBody::new();
            body.content
                .insert("application/json".to_string(), content.into());
            op.request_body = Some(body.into());
        }
        let mut responses = Responses::new();
        for r in spec.responses {
            let mut resp = Response::new(r.about);
            if !r.schema.is_empty() {
                let mut content = Content::new(Some(Ref::from_schema_name(r.schema)));
                content.example = json_example(r.example);
                resp.content
                    .insert("application/json".to_string(), content.into());
            }
            responses.responses.insert(r.code.to_string(), resp.into());
        }
        op.responses = responses;
        paths.add_path_operation(spec.path, vec![method], op);
    }
    let mut info = Info::new("Posta", env!("CARGO_PKG_VERSION"));
    info.description = Some(INFO_DESCRIPTION.to_string());
    let mut api = OpenApi::new(info, paths);
    let mut auth = Tag::new("Auth");
    auth.description =
        Some("Autenticación: registro de cuentas y emisión de sesiones.".to_string());
    let mut salud = Tag::new("salud");
    salud.description = Some("Estado del servicio y la base, para monitores.".to_string());
    let mut postas = Tag::new("Postas");
    postas.description = Some(
        "Cartelera: publicación, edición, listado, resolución, baja, catálogo y zonas.".to_string(),
    );
    let mut voz = Tag::new("Voz");
    voz.description =
        Some("Voz a texto: transcribe un WAV con Whisper local (exige sesión).".to_string());
    let mut admin = Tag::new("Admin");
    admin.description =
        Some("Administración de usuarios: lista, cambio de rol y baja.".to_string());
    api.tags = Some(vec![auth, salud, postas, voz, admin]);
    api.components = Some(
        ComponentsBuilder::new()
            .schema_from::<RegisterInput>()
            .schema_from::<RegisterOutput>()
            .schema_from::<LoginInput>()
            .schema_from::<LoginOutput>()
            .schema_from::<LogoutOutput>()
            .schema_from::<RefreshOutput>()
            .schema_from::<VerifyRequestInput>()
            .schema_from::<VerifyRequestOutput>()
            .schema_from::<VerifyConfirmInput>()
            .schema_from::<VerifyConfirmOutput>()
            .schema_from::<RecoveryRequestInput>()
            .schema_from::<RecoveryRequestOutput>()
            .schema_from::<RecoveryResetInput>()
            .schema_from::<RecoveryResetOutput>()
            .schema_from::<Health>()
            .schema_from::<DbHealth>()
            .schema_from::<Live>()
            .schema_from::<PostaInput>()
            .schema_from::<PostaItemInput>()
            .schema_from::<EditarPostaInput>()
            .schema_from::<PosicionInput>()
            .schema_from::<Posta>()
            .schema_from::<PostaItem>()
            .schema_from::<Plantilla>()
            .schema_from::<PlantillaItem>()
            .schema_from::<Categoria>()
            .schema_from::<PostaMensaje>()
            .schema_from::<CrearMensajeInput>()
            .schema_from::<CrearMensajeOutput>()
            .schema_from::<Deteccion>()
            .schema_from::<EncuentroInput>()
            .schema_from::<TranscribirOutput>()
            .schema_from::<VerificarZona>()
            .schema_from::<Zona>()
            .schema_from::<BorradorTurnoInput>()
            .schema_from::<BorradorOutput>()
            .schema_from::<BorradorVistaPrevia>()
            .schema_from::<DescarteOutput>()
            .schema_from::<AdminUserRow>()
            .schema_from::<CambiarRolInput>()
            .schema_from::<ErrorDetail>()
            .schema_from::<ErrorEnvelope>()
            .build(),
    );
    api
}

/// Arma la spec desde el registro único; alias para los tests y el arranque.
pub fn openapi() -> OpenApi {
    let specs: Vec<RouteSpec> = all_routes().into_iter().map(|(s, _)| s).collect();
    openapi_desde(&specs)
}

/// Monta `/openapi.json` y `/docs` fuera del registro: son infraestructura de
/// documentación, no endpoints de la API, por eso no aparecen en el banner.
pub fn mount_docs(cfg: &mut web::ServiceConfig, spec_json: String, docs_html: String) {
    let j = spec_json.clone();
    cfg.route(
        "/openapi.json",
        web::get().to(move || {
            let j = j.clone();
            async move { HttpResponse::Ok().content_type("application/json").body(j) }
        }),
    );
    let h = docs_html.clone();
    cfg.route(
        "/docs",
        web::get().to(move || {
            let h = h.clone();
            async move {
                HttpResponse::Ok()
                    .content_type("text/html; charset=utf-8")
                    .body(h)
            }
        }),
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::utils::routes::Method;

    // Cada endpoint del registro tiene que estar en la spec con su método.
    #[test]
    fn spec_cubre_todo_el_registro() {
        let api = openapi();
        for (spec, _) in all_routes() {
            if spec.method == Method::Head {
                continue;
            }
            let item = api.paths.get_path_item(spec.path);
            assert!(item.is_some(), "sin spec: {} {}", spec.method, spec.path);
            let Some(item) = item else { continue };
            let op = match spec.method {
                Method::Get => &item.get,
                Method::Post => &item.post,
                Method::Patch => &item.patch,
                Method::Delete => &item.delete,
                Method::Head => unreachable!(),
            };
            assert!(op.is_some(), "sin método: {} {}", spec.method, spec.path);
        }
    }

    // Cada schema que nombra el registro tiene que existir en components.
    #[test]
    fn schemas_referenciados_existen() {
        let api = openapi();
        let Some(components) = api.components.as_ref() else {
            assert!(api.components.is_some(), "components");
            return;
        };
        let mut names: Vec<&str> = Vec::new();
        for (spec, _) in all_routes() {
            if let Some(req) = spec.request {
                names.push(req);
            }
            for r in spec.responses {
                if !r.schema.is_empty() {
                    names.push(r.schema);
                }
            }
        }
        for name in names {
            assert!(
                components.schemas.contains_key(name),
                "schema sin registrar: {name}"
            );
        }
    }

    // Un ejemplo podrido no voltea el arranque: sale sin ejemplo y el test
    // doc_completa avisa en CI.
    #[test]
    fn ejemplo_podrido_no_panica() {
        assert!(json_example(Some(r#"{"a":1}"#)).is_some());
        assert!(json_example(Some("{podrido")).is_none());
        assert!(json_example(None).is_none());
        // Si panica, falla el test: la construcción no debe voltear nunca.
        let spec = openapi();
        assert!(!spec.paths.paths.is_empty());
    }

    // Una ficha incompleta (ejemplo podrido, schema vacío) no voltea la
    // construcción de la spec servida en /openapi.json y /docs.
    #[test]
    fn ficha_incompleta_no_panica() {
        use crate::utils::routes::{Access, DocResponse};
        const RESP: &[DocResponse] = &[DocResponse {
            code: 200,
            schema: "",
            about: "salud",
            example: Some("{podrido"),
        }];
        let rota = RouteSpec {
            method: Method::Get,
            path: "/rota",
            module: None,
            access: Access::Public,
            about: "rota",
            tag: "salud",
            docs: None,
            request: None,
            request_example: Some("{podrido"),
            responses: RESP,
        };
        let api = openapi_desde(&[rota]);
        assert!(api.paths.get_path_item("/rota").is_some());
    }

    // Cada explicación tiene texto y cada ejemplo es JSON válido: la doc no
    // puede quedar vacía ni mentir con un ejemplo que no parsea.
    #[test]
    fn doc_completa_y_ejemplos_validos() {
        for (spec, _) in all_routes() {
            if let Some(ex) = spec.request_example {
                assert!(
                    serde_json::from_str::<serde_json::Value>(ex).is_ok(),
                    "ejemplo de request inválido"
                );
            }
            for r in spec.responses {
                assert!(
                    !r.about.is_empty(),
                    "respuesta sin explicar: {} {}",
                    spec.method,
                    r.code
                );
                if let Some(ex) = r.example {
                    assert!(
                        serde_json::from_str::<serde_json::Value>(ex).is_ok(),
                        "ejemplo de respuesta inválido"
                    );
                }
            }
        }
    }
}
