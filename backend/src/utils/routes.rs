use actix_web::{FromRequest, Handler, Responder, Route, web};
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::utils::error::AppError;
use crate::utils::res;

/// Quién puede llamar a la ruta. `Session` y `Admin` exigen extractor con ese
/// nivel; hoy ningún endpoint pide `Admin`.
#[derive(Clone, Copy)]
pub enum Access {
    Public,
    Session,
    Admin,
}

impl Access {
    /// Etiqueta plana para la tabla del banner.
    pub fn label(self) -> &'static str {
        match self {
            Access::Public => "público",
            Access::Session => "sesión",
            Access::Admin => "admin",
        }
    }
}

/// Ficha de una ruta para el banner, la tabla y la spec OpenAPI.
/// `request` nombra el schema del body (None si no hay); `docs` es la
/// explicación larga del endpoint (markdown); `responses` lista cada código
/// con su explicación y un ejemplo JSON de muestra.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Method {
    Get,
    Post,
    Patch,
    Delete,
    Head,
}

impl Method {
    /// Nombre plano para el banner y la tabla.
    pub fn as_str(self) -> &'static str {
        match self {
            Method::Get => "GET",
            Method::Post => "POST",
            Method::Patch => "PATCH",
            Method::Delete => "DELETE",
            Method::Head => "HEAD",
        }
    }

    /// Método OpenAPI correspondiente; `Head` no se documenta (se filtra antes).
    fn http_method(self) -> Option<HttpMethod> {
        match self {
            Method::Get => Some(HttpMethod::Get),
            Method::Post => Some(HttpMethod::Post),
            Method::Patch => Some(HttpMethod::Patch),
            Method::Delete => Some(HttpMethod::Delete),
            Method::Head => None,
        }
    }

    /// Ruta actix correspondiente, sin fallback silencioso.
    fn route_to<F, A>(self, handler: F) -> Route
    where
        F: Handler<A>,
        A: FromRequest + 'static,
        F::Output: Responder + 'static,
    {
        match self {
            Method::Get => web::get().to(handler),
            Method::Post => web::post().to(handler),
            Method::Patch => web::patch().to(handler),
            Method::Delete => web::delete().to(handler),
            Method::Head => web::head().to(handler),
        }
    }
}

impl std::fmt::Display for Method {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.as_str())
    }
}
#[derive(Clone)]
pub struct RouteSpec {
    pub method: Method,
    pub path: &'static str,
    pub access: Access,
    pub about: &'static str,
    pub tag: &'static str,
    pub docs: Option<&'static str>,
    pub request: Option<&'static str>,
    pub request_example: Option<&'static str>,
    pub responses: &'static [DocResponse],
}

/// Una respuesta documentada: código, schema, explicación del estado en este
/// endpoint y un ejemplo JSON de muestra (se valida al armar la spec).
#[derive(Clone, Copy)]
pub struct DocResponse {
    pub code: u16,
    pub schema: &'static str,
    pub about: &'static str,
    pub example: Option<&'static str>,
}

/// Una ruta montada más su ficha para el banner y la spec OpenAPI.
pub type Entry = (RouteSpec, Route);

/// Registra una ruta del registro único con el método dado; arma la ficha y
/// la ruta actix juntas, sin intermediarios.
pub fn endpoint<F, A>(
    method: Method,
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
    let route = method.route_to(handler);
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

/// Monta entradas del registro en actix. Es la única vía permitida para
/// registrar rutas: nada de `cfg.route` fuera de este archivo.
pub fn mount(cfg: &mut web::ServiceConfig, entries: Vec<Entry>) {
    for (spec, route) in entries {
        cfg.route(spec.path, route);
    }
}

// Endpoint que crea: recibe el service pelado (validate + 201 van adentro).
// La ruta queda: created("/register", Access::Public, "...", execute)
/// Registra un endpoint con el código dado: valida el body, ejecuta el
/// service y responde con ese `status`. `created` es este mismo con 201.
pub fn respond_with<I, O, F, Fut>(
    status: u16,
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
            Ok::<_, AppError>(res::status(status).json(service(input).await?))
        }
    };
    (
        RouteSpec { method: Method::Post, path, access, about, tag, docs, request, request_example, responses },
        web::post().to(h),
    )
}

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
    respond_with(201, path, access, about, tag, docs, request, request_example, responses, service)
}

use crate::modules::{auth, health};

/// Un caso de error propio del endpoint (sin contar 400/500 automáticos).
pub struct ErrorCase {
    /// Código HTTP del error.
    pub code: u16,
    /// Qué significa ese código en este endpoint.
    pub about: &'static str,
    /// Ejemplo JSON de muestra.
    pub example: Option<&'static str>,
}

/// About del 400 automático (validación).
const AUTO_400_ABOUT: &str = "El cuerpo no pasó validación o vino incompleto.";
/// Ejemplo del 400 automático.
const AUTO_400_EXAMPLE: &str = r#"{"error":{"code":"VALIDATION","message":"Datos inválidos: username: el usuario mide 3 a 30 caracteres"}}"#;
/// About del 500 automático (fallo interno).
const AUTO_500_ABOUT: &str = "Fallo interno: el detalle queda en el log, al cliente va mensaje genérico.";
/// Ejemplo del 500 automático.
const AUTO_500_EXAMPLE: &str = r#"{"error":{"code":"INTERNAL","message":"Error interno del servidor"}}"#;

/// Contrato de un endpoint: todo lo derivable de la declaración sale solo.
/// `SUCCESS_SCHEMA` nombra el schema de salida (ej. `RegisterOutput`); el
/// resto de la ficha y el handler se arman en `endpoint_of`.
pub trait Endpoint {
    type Input: Validate + for<'de> Deserialize<'de> + 'static;
    type Output: Serialize + 'static;
    const METHOD: Method;
    const PATH: &'static str;
    const ACCESS: Access;
    const ABOUT: &'static str;
    const TAG: &'static str;
    const DOCS: Option<&'static str> = None;
    const REQUEST: Option<&'static str> = None;
    const REQUEST_EXAMPLE: Option<&'static str> = None;
    const SUCCESS_SCHEMA: &'static str;
    const SUCCESS_ABOUT: &'static str;
    const SUCCESS_EXAMPLE: Option<&'static str> = None;
    const ERRORS: &'static [ErrorCase] = &[];
    fn execute(input: Self::Input) -> impl std::future::Future<Output = Result<Self::Output, AppError>>;
}

/// Arma la Entry desde la declaración: valida, ejecuta y responde el código
/// de éxito por método (POST → 201, resto → 200). Las respuestas son el éxito
/// más `ERRORS` más el 400 de validación y el 500 interno automáticos.
pub fn endpoint_of<E: Endpoint + 'static>() -> Entry {
    let status = match E::METHOD {
        Method::Post => 201,
        _ => 200,
    };
    let mut responses = Vec::with_capacity(E::ERRORS.len() + 3);
    responses.push(DocResponse {
        code: status,
        schema: E::SUCCESS_SCHEMA,
        about: E::SUCCESS_ABOUT,
        example: E::SUCCESS_EXAMPLE,
    });
    for e in E::ERRORS {
        responses.push(DocResponse {
            code: e.code,
            schema: "ErrorEnvelope",
            about: e.about,
            example: e.example,
        });
    }
    responses.push(DocResponse {
        code: 400,
        schema: "ErrorEnvelope",
        about: AUTO_400_ABOUT,
        example: Some(AUTO_400_EXAMPLE),
    });
    responses.push(DocResponse {
        code: 500,
        schema: "ErrorEnvelope",
        about: AUTO_500_ABOUT,
        example: Some(AUTO_500_EXAMPLE),
    });
    let responses: &'static [DocResponse] = Box::leak(responses.into_boxed_slice());
    respond_with::<E::Input, E::Output, _, _>(
        status,
        E::PATH,
        E::ACCESS,
        E::ABOUT,
        E::TAG,
        E::DOCS,
        E::REQUEST,
        E::REQUEST_EXAMPLE,
        responses,
        E::execute,
    )
}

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

/// Arma la spec desde el registro único; alias para los tests y el arranque.
pub fn openapi() -> OpenApi {
    let specs: Vec<RouteSpec> = all_routes().into_iter().map(|(s, _)| s).collect();
    openapi_desde(&specs)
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
            if spec.method == Method::Head {
                continue;
            }
            let item = api.paths.get_path_item(spec.path);
            assert!(item.is_some(), "sin spec: {} {}", spec.method, spec.path);
            let item = item.expect("revisado arriba");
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
