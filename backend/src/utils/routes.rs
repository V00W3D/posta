use actix_web::{FromRequest, Handler, Responder, Route, web};
use serde::{Deserialize, Serialize};
use utoipa::openapi::path::HttpMethod;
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

/// Atajos plug&play para declarar endpoints sin ceremonia:
/// `const ACCESS: Access = public;`. Van en minúscula a propósito (ver el
/// allow): se leen como valores, no como tipos ni variantes.
#[allow(non_upper_case_globals)]
pub const public: Access = Access::Public;
/// Ver `public`.
#[allow(non_upper_case_globals)]
pub const session: Access = Access::Session;
/// Ver `public`.
#[allow(non_upper_case_globals)]
pub const admin: Access = Access::Admin;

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
    pub(crate) fn http_method(self) -> Option<HttpMethod> {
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

/// Atajos plug&play para declarar endpoints sin ceremonia:
/// `const METHOD: Method = post;`. Minúscula a propósito (ver el allow).
#[allow(non_upper_case_globals)]
pub const get: Method = Method::Get;
/// Ver `get`.
#[allow(non_upper_case_globals)]
pub const post: Method = Method::Post;
/// Ver `get`.
#[allow(non_upper_case_globals)]
pub const patch: Method = Method::Patch;
/// Ver `get`.
#[allow(non_upper_case_globals)]
pub const delete: Method = Method::Delete;
/// Ver `get`.
#[allow(non_upper_case_globals)]
pub const head: Method = Method::Head;
#[derive(Clone)]
pub struct RouteSpec {
    pub method: Method,
    pub path: &'static str,
    pub module: Option<&'static str>,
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

/// Ficha documental de una ruta (dueño único de los campos de doc/OpenAPI).
/// Agrupa lo que antes viajaba como 6 args sueltos en `endpoint`/`respond_with`.
#[derive(Clone, Copy)]
pub struct DocMeta {
    pub about: &'static str,
    pub tag: &'static str,
    pub docs: Option<&'static str>,
    pub request: Option<&'static str>,
    pub request_example: Option<&'static str>,
    pub responses: &'static [DocResponse],
}

/// Una ruta montada más su ficha para el banner y la spec OpenAPI.
pub type Entry = (RouteSpec, Route);

/// Registra una ruta del registro único con el método dado; arma la ficha y
/// la ruta actix juntas, sin intermediarios.
pub fn endpoint<F, A>(
    method: Method,
    path: &'static str,
    access: Access,
    meta: DocMeta,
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
            module: None,
            access,
            about: meta.about,
            tag: meta.tag,
            docs: meta.docs,
            request: meta.request,
            request_example: meta.request_example,
            responses: meta.responses,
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
/// Registra un endpoint con el código dado: valida el body, ejecuta el
/// service y responde con ese `status`. `created` es este mismo con 201.
pub fn respond_with<I, O, F, Fut>(
    status: u16,
    path: &'static str,
    access: Access,
    meta: DocMeta,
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
        RouteSpec {
            method: Method::Post,
            path,
            module: None,
            access,
            about: meta.about,
            tag: meta.tag,
            docs: meta.docs,
            request: meta.request,
            request_example: meta.request_example,
            responses: meta.responses,
        },
        web::post().to(h),
    )
}

/// Registra un endpoint de creación: valida el body, ejecuta el service y
/// responde 201 con el `Output`. El service se pasa por nombre, sin closure.
pub fn created<I, O, F, Fut>(
    path: &'static str,
    access: Access,
    meta: DocMeta,
    service: F,
) -> Entry
where
    I: Validate + for<'de> Deserialize<'de> + 'static,
    O: Serialize + 'static,
    F: Fn(I) -> Fut + Clone + Send + Sync + 'static,
    Fut: std::future::Future<Output = Result<O, AppError>> + 'static,
{
    respond_with(201, path, access, meta, service)
}

use crate::modules::{admin, auth, borradores, health, postas, voz};

/// Un caso de error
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
const AUTO_500_ABOUT: &str =
    "Fallo interno: el detalle queda en el log, al cliente va mensaje genérico.";
/// Ejemplo del 500 automático.
const AUTO_500_EXAMPLE: &str =
    r#"{"error":{"code":"INTERNAL","message":"Error interno del servidor"}}"#;

/// Contrato de un endpoint: todo lo derivable de la declaración sale solo.
/// `SUCCESS_SCHEMA` nombra el schema de salida (ej. `RegisterOutput`); el
/// resto de la ficha y el handler se arman en `endpoint_of`.
///
/// Convención de path: si `PATH` es `None` (el default), el path se deriva
/// del nombre del tipo: último segmento de `type_name`, en minúsculas, con
/// prefijo `/` (`Register` → `/register`). Los casos especiales lo
/// sobreescriben con `Some(...)` (salud declara `Some("/")` si usara el trait).
pub trait Endpoint {
    type Input: Validate + for<'de> Deserialize<'de> + 'static;
    type Output: Serialize + 'static;
    const METHOD: Method;
    const PATH: Option<&'static str> = None;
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
    fn execute(
        input: Self::Input,
    ) -> impl std::future::Future<Output = Result<Self::Output, AppError>>;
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
    let path: &'static str = match E::PATH {
        Some(p) => p,
        None => {
            let full = std::any::type_name::<E>();
            let last = full.rsplit("::").next().unwrap_or(full);
            let lower = last.to_lowercase();
            let leaked: &'static str = Box::leak(format!("/{lower}").into_boxed_str());
            leaked
        }
    };
    respond_with::<E::Input, E::Output, _, _>(
        status,
        path,
        E::ACCESS,
        DocMeta {
            about: E::ABOUT,
            tag: E::TAG,
            docs: E::DOCS,
            request: E::REQUEST,
            request_example: E::REQUEST_EXAMPLE,
            responses,
        },
        E::execute,
    )
}

/// Etiqueta un lote de entradas con su módulo. Lo usa cada `modules/<x>`
/// para devolver sus rutas ya agrupadas; el que no tiene módulo (salud `/`)
/// va sin título en el banner.
pub fn group(module: &'static str, entries: Vec<Entry>) -> Vec<Entry> {
    entries
        .into_iter()
        .map(|(mut spec, route)| {
            spec.module = Some(module);
            (spec, route)
        })
        .collect()
}

/// Junta las rutas de todos los módulos. De acá salen el montaje, la tabla
/// del banner y la spec OpenAPI: las tres ven exactamente lo mismo.
/// Van agrupadas por módulo; salud (`/`, sin módulo) va al final sin título.
pub fn all_routes() -> Vec<Entry> {
    let mut out = group(auth::MODULE, auth::routes());
    out.extend(group(postas::MODULE, postas::routes()));
    out.extend(group(borradores::MODULE, borradores::routes()));
    out.extend(group(voz::MODULE, voz::routes()));
    out.extend(group(admin::MODULE, admin::routes()));
    out.extend(health::routes());
    out
}
