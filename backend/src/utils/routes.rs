use actix_web::{FromRequest, Handler, Responder, Route, web};
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::utils::error::AppError;
use crate::utils::logfmt::{Access, RouteSpec};
use crate::utils::res;

/// Una ruta montada más su ficha para el banner y la spec OpenAPI.
pub type Entry = (RouteSpec, Route);

fn entry<F, A>(
    method: &'static str,
    path: &'static str,
    access: Access,
    about: &'static str,
    request: Option<&'static str>,
    responses: &'static [(u16, &'static str)],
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
            request,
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
    request: Option<&'static str>,
    responses: &'static [(u16, &'static str)],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("GET", path, access, about, request, responses, h)
}
/// Registra una ruta POST del registro único.
pub fn post<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    request: Option<&'static str>,
    responses: &'static [(u16, &'static str)],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("POST", path, access, about, request, responses, h)
}
/// Registra una ruta PATCH del registro único.
pub fn patch<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    request: Option<&'static str>,
    responses: &'static [(u16, &'static str)],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("PATCH", path, access, about, request, responses, h)
}
/// Registra una ruta DELETE del registro único.
pub fn delete<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    request: Option<&'static str>,
    responses: &'static [(u16, &'static str)],
    h: F,
) -> Entry
where
    F: Handler<A>,
    A: FromRequest + 'static,
    F::Output: Responder + 'static,
{
    entry("DELETE", path, access, about, request, responses, h)
}
/// Registra una ruta HEAD del registro único. Hoy solo es alias de `GET /`
/// para monitores que sondean sin cuerpo.
pub fn head<F, A>(
    path: &'static str,
    access: Access,
    about: &'static str,
    request: Option<&'static str>,
    responses: &'static [(u16, &'static str)],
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
            request,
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
    request: Option<&'static str>,
    responses: &'static [(u16, &'static str)],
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
        RouteSpec { method: "POST", path, access, about, request, responses },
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
use utoipa::openapi::{Content, Info, OpenApi, Paths, Ref, Responses};

use crate::modules::auth::register::{Input as RegisterInput, Output as RegisterOutput};
use crate::modules::health::contracts::health::{DbHealth, Health};
use crate::utils::error::{ErrorDetail, ErrorEnvelope};

/// Frase canónica por código de estado para la spec.
fn describe(code: u16) -> &'static str {
    match code {
        200 => "OK",
        201 => "Creado",
        400 => "Datos inválidos",
        401 => "Credenciales inválidas",
        403 => "Prohibido",
        404 => "No encontrado",
        409 => "Conflicto",
        500 => "Error interno",
        503 => "Degradado",
        _ => "",
    }
}

/// Arma la spec OpenAPI desde el registro único: cada Entry no-HEAD aporta su
/// operación con el body y las respuestas que declara. Los schemas se
/// registran una sola vez acá, por nombre.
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
        if let Some(req) = spec.request {
            let mut body = RequestBody::new();
            body.content.insert(
                "application/json".to_string(),
                Content::new(Some(Ref::from_schema_name(req))).into(),
            );
            op.request_body = Some(body.into());
        }
        let mut responses = Responses::new();
        for (code, schema) in spec.responses {
            let mut resp = Response::new(describe(*code));
            if !schema.is_empty() {
                resp.content.insert(
                    "application/json".to_string(),
                    Content::new(Some(Ref::from_schema_name(*schema))).into(),
                );
            }
            responses.responses.insert(code.to_string(), resp.into());
        }
        op.responses = responses;
        paths.add_path_operation(spec.path, vec![method], op);
    }
    let mut api = OpenApi::new(Info::new("Posta", env!("CARGO_PKG_VERSION")), paths);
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
            for (_, schema) in spec.responses {
                if !schema.is_empty() {
                    names.push(schema);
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
}
