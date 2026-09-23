use actix_web::{FromRequest, Handler, Responder, Route, web};
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::utils::error::AppError;
use crate::utils::logfmt::{Access, DocResponse, RouteSpec};
use crate::utils::res;

/// Una ruta montada más su ficha para el banner y la spec OpenAPI.
pub type Entry = (RouteSpec, Route);

fn entry<F, A>(
    method: &'static str,
    path: &'static str,
    access: Access,
    about: &'static str,
    tag: &'static str,
    docs: Option<&'static str>,
    request: Option<&'static str>,
    request_example: Option<&'static str>,
    responses: &'static [DocResponse],
    handler: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    let route = match method {
        "GET" => web::get().to(handler),
        "POST" => web::post().to(handler),
        "PATCH" => web::patch().to(handler),
        "DELETE" => web::delete().to(handler),
        _ => web::route().to(handler),
    };
    (
        RouteSpec {
            method,
            path,
            access,
            about,
            tag,
            docs,
            request,
            request_example,
            responses,
        },
        route,
    )
}

/// Registra una ruta GET del registro único.
pub fn get<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    tag: &'static str,
    docs: Option<&'static str>,
    request: Option<&'static str>,
    request_example: Option<&'static str>,
    responses: &'static [DocResponse],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("GET", path, access, about, tag, docs, request, request_example, responses, h)
}
/// Registra una ruta POST del registro único.
pub fn post<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    tag: &'static str,
    docs: Option<&'static str>,
    request: Option<&'static str>,
    request_example: Option<&'static str>,
    responses: &'static [DocResponse],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("POST", path, access, about, tag, docs, request, request_example, responses, h)
}
/// Registra una ruta PATCH del registro único.
pub fn patch<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    tag: &'static str,
    docs: Option<&'static str>,
    request: Option<&'static str>,
    request_example: Option<&'static str>,
    responses: &'static [DocResponse],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("PATCH", path, access, about, tag, docs, request, request_example, responses, h)
}
/// Registra una ruta DELETE del registro único.
pub fn delete<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    tag: &'static str,
    docs: Option<&'static str>,
    request: Option<&'static str>,
    request_example: Option<&'static str>,
    responses: &'static [DocResponse],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("DELETE", path, access, about, tag, docs, request, request_example, responses, h)
}
/// Registra una ruta HEAD del registro único. Hoy solo es alias de `GET /`
/// para monitores que sondean sin cuerpo.
pub fn head<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    tag: &'static str,
    docs: Option<&'static str>,
    request: Option<&'static str>,
    request_example: Option<&'static str>,
    responses: &'static [DocResponse],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    (
        RouteSpec {
            method: "HEAD",
            path,
            access,
            about,
            tag,
            docs,
            request,
            request_example,
            responses,
        },
        web::head().to(h),
    )
}

/// Monta entradas del registro en actix. Es la única vía permitida para
/// registrar rutas: nada de `cfg.route` fuera de este archivo.
pub fn mount(cfg: &mut web::ServiceConfig, entries: Vec<Entry>) {
    for (spec, route) in entries {
        cfg.route(spec.path, route);
    }
}

// Endpoint que crea: recibe el service pelado (validate + 201 van adentro).
// La ruta queda: created("/register", Access::Public, "...", execute)
/// Registra un endpoint de creación: valida el body, ejecuta el service y
/// responde 201 con el `Output`. El service se pasa por nombre, sin closure.
pub fn created<I, O, F, Fut>(
    path: &'static str,
    access: Access,
    about: &'static str,
    tag: &'static str,
    docs: Option<&'static str>,
    request: Option<&'static str>,
    request_example: Option<&'static str>,
    responses: &'static [DocResponse],
    service: F,
) -> Entry
where
    I: Validate + for<'de> Deserialize<'de> + 'static,
    O: Serialize + 'static,
    F: Fn(I) -> Fut + Clone + Send + Sync + 'static,
    Fut: std::future::Future<Output = Result<O, AppError>> + 'static,
{
    let h = move |b: web::Json<I>| {
        let service = service.clone();
        async move {
            let input = b.into_inner();
            input.validate()?;
            Ok::<_, AppError>(res::status(201).json(service(input).await?))
        }
    };
    (
        RouteSpec { method: "POST", path, access, about, tag, docs, request, request_example, responses },
        web::post().to(h),
    )
}

use crate::modules::{auth, health};

/// Junta las rutas de todos los módulos. De acá salen el montaje, la tabla
/// del banner y la spec OpenAPI: las tres ven exactamente lo mismo.
pub fn all_routes() -> Vec<Entry> {
    let mut out = auth::routes();
    out.extend(health::routes());
    out
}

use utoipa::openapi::path::{HttpMethod, Operation};
use utoipa::openapi::request_body::RequestBody;
use utoipa::openapi::response::Response;
use utoipa::openapi::schema::ComponentsBuilder;
use utoipa::openapi::{Content, Info, OpenApi, Paths, Ref, Responses, Tag};

use crate::modules::auth::register::{Input as RegisterInput, Output as RegisterOutput};
use crate::modules::health::{DbHealth, Health};
use crate::utils::error::{ErrorDetail, ErrorEnvelope};

/// Presentación de la API para la spec (markdown, la renderiza Scalar).
/// Solo afirma lo que el código hace: endpoints públicos, sobre de error y
/// salud en objeto plano.
const INFO_DESCRIPTION: &str = "API de **Posta**, la cartelera hiperlocal: los vecinos publican *postas* (lo que venden, buscan, encontraron o quieren avisar).\n\n* Los endpoints actuales son **públicos**: ninguno exige autenticación. `POST /register` emite un token de sesión, para cuando los endpoints la requieran.\n* Los errores responden `{ \"error\": { \"code\", \"message\" } }`: `code` es máquina (`VALIDATION`, `CONFLICT`, ...) y `message` es para mostrar.\n* La salud (`GET /`) es un objeto plano a propósito: los monitores no desenvuelven formatos.";

/// Parsea un ejemplo JSON de la doc; si se pudrió, devuelve `None` en vez de
/// voltear el arranque (el test `doc_completa` avisa en CI).
fn json_example(ex: Option<&'static str>) -> Option<serde_json::Value> {
    ex.and_then(|s| serde_json::from_str(s).ok())
}

/// Arma la spec OpenAPI desde el registro único: cada Entry no-HEAD aporta su
/// operación con explicación larga, body con ejemplo y respuestas con
/// explicación y ejemplo propios. Los schemas se registran una sola vez acá,
/// por nombre. Los ejemplos son literales JSON y se validan en tests.
pub fn openapi() -> OpenApi {
    let mut paths = Paths::new();
    for (spec, _) in all_routes() {
        let method = match spec.method {
            "GET" => HttpMethod::Get,
            "POST" => HttpMethod::Post,
            "PATCH" => HttpMethod::Patch,
            "DELETE" => HttpMethod::Delete,
            _ => continue,
        };
        let mut op = Operation::new();
        op.summary = Some(spec.about.to_string());
        op.description = spec.docs.map(|d| d.to_string());
        op.tags = Some(vec![spec.tag.to_string()]);
        if let Some(req) = spec.request {
            let mut content =
                Content::new(Some(Ref::from_schema_name(req)));
            content.example = json_example(spec.request_example);
            let mut body = RequestBody::new();
            body.content.insert("application/json".to_string(), content.into());
            op.request_body = Some(body.into());
        }
        let mut responses = Responses::new();
        for r in spec.responses {
            let mut resp = Response::new(r.about);
            if !r.schema.is_empty() {
                let mut content =
                    Content::new(Some(Ref::from_schema_name(r.schema)));
                content.example = json_example(r.example);
                resp.content.insert(
                    "application/json".to_string(),
                    content.into(),
                );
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
    auth.description = Some("Autenticación: registro de cuentas y emisión de sesiones.".to_string());
    let mut salud = Tag::new("salud");
    salud.description =
        Some("Estado del servicio y la base, para monitores.".to_string());
    api.tags = Some(vec![auth, salud]);
    api.components = Some(
        ComponentsBuilder::new()
            .schema_from::<RegisterInput>()
            .schema_from::<RegisterOutput>()
            .schema_from::<Health>()
            .schema_from::<DbHealth>()
            .schema_from::<ErrorDetail>()
            .schema_from::<ErrorEnvelope>()
            .build(),
    );
    api
}

use actix_web::HttpResponse;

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
            async move { HttpResponse::Ok().content_type("text/html; charset=utf-8").body(h) }
        }),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    // Cada endpoint del registro tiene que estar en la spec con su método.
    #[test]
    fn spec_cubre_todo_el_registro() {
        let api = openapi();
        for (spec, _) in all_routes() {
            if spec.method == "HEAD" {
                continue;
            }
            let item = api.paths.get_path_item(spec.path);
            assert!(item.is_some(), "sin spec: {} {}", spec.method, spec.path);
            let item = item.expect("revisado arriba");
            let op = match spec.method {
                "GET" => &item.get,
                "POST" => &item.post,
                "PATCH" => &item.patch,
                "DELETE" => &item.delete,
                _ => unreachable!(),
            };
            assert!(op.is_some(), "sin método: {} {}", spec.method, spec.path);
        }
    }

    // Cada schema que nombra el registro tiene que existir en components.
    #[test]
    fn schemas_referenciados_existen() {
        let api = openapi();
        let components = api.components.as_ref().expect("components");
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
        let _ = openapi();
    }

    // Cada explicación tiene texto y cada ejemplo es JSON válido: la doc no
    // puede quedar vacía ni mentir con un ejemplo que no parsea.
    #[test]
    fn doc_completa_y_ejemplos_validos() {
        for (spec, _) in all_routes() {
            if let Some(ex) = spec.request_example {
                serde_json::from_str::<serde_json::Value>(ex)
                    .expect("ejemplo de request inválido");
            }
            for r in spec.responses {
                assert!(
                    !r.about.is_empty(),
                    "respuesta sin explicar: {} {}",
                    spec.method,
                    r.code
                );
                if let Some(ex) = r.example {
                    serde_json::from_str::<serde_json::Value>(ex).expect(
                        "ejemplo de respuesta inválido",
                    );
                }
            }
        }
    }
}
