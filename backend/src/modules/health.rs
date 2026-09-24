use std::sync::OnceLock;
use std::time::Instant;

use serde::Serialize;

use utoipa::ToSchema;

use crate::utils::db;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocResponse, Method};
use crate::utils::routes::{Entry, endpoint};

/// Estado del servicio y la base. Objeto plano para monitores.
#[derive(Serialize, ToSchema)]
pub struct Health {
    /// Estado general: `ok`, o `degraded` si la base falla.
    #[schema(value_type = String)]
    pub status: &'static str,
    /// Nombre del servicio (`posta-backend`).
    #[schema(value_type = String)]
    pub service: &'static str,
    /// Versión del binario.
    #[schema(value_type = String)]
    pub version: &'static str,
    /// Segundos desde el arranque.
    pub uptime_s: u64,
    /// Estado de la base de datos.
    pub db: DbHealth,
}

/// Resultado del chequeo periódico (`SELECT 1` con 2 segundos de espera).
#[derive(Serialize, ToSchema)]
pub struct DbHealth {
    /// `ok`, o `error` si el chequeo falló.
    #[schema(value_type = String)]
    pub status: &'static str,
    /// Milisegundos que tardó el chequeo; ausente si falló.
    pub latency_ms: Option<u64>,
    /// Categoría del fallo (`timeout` o `error`); ausente si salió bien.
    pub error: Option<String>,
}

static START: OnceLock<Instant> = OnceLock::new();

/// Guarda el instante de arranque para calcular `uptime_s`. Se llama una vez.
pub fn mark_start() {
    START.set(Instant::now()).ok();
}

/// Responde el estado con 200 (`ok`) o 503 (`degraded`), con
/// `Cache-Control: no-store` para que los monitores vean siempre el actual.
pub async fn handle() -> impl actix_web::Responder {
    let start = Instant::now();
    let db_status = match tokio::time::timeout(
        std::time::Duration::from_secs(2),
        db::query(
            r#"
            SELECT 1
            "#,
            &[],
        ),
    )
    .await
    {
        Ok(Ok(_)) => DbHealth {
            status: "ok",
            latency_ms: Some(start.elapsed().as_millis() as u64),
            error: None,
        },
        Ok(Err(e)) => {
            let cat = match e {
                AppError::Unavailable => "timeout",
                _ => "error",
            };
            DbHealth {
                status: "error",
                latency_ms: None,
                error: Some(cat.to_string()),
            }
        }
        Err(_) => DbHealth {
            status: "error",
            latency_ms: None,
            error: Some("timeout".to_string()),
        },
    };
    let ok = db_status.status == "ok";
    let uptime = START
        .get()
        .expect("mark_start() antes de handle()")
        .elapsed()
        .as_secs();
    let body = Health {
        status: if ok { "ok" } else { "degraded" },
        service: "posta-backend",
        version: env!("CARGO_PKG_VERSION"),
        uptime_s: uptime,
        db: db_status,
    };
    let mut res = res::status(if ok { 200 } else { 503 }).json(body);
    res.headers_mut().insert(
        actix_web::http::header::CACHE_CONTROL,
        actix_web::http::header::HeaderValue::from_static("no-store"),
    );
    res
}

/// Chequea la base igual que `handle` pero responde solo el estado, sin cuerpo
/// JSON: es lo que monitorean los `HEAD /`.
pub async fn handle_head() -> impl actix_web::Responder {
    let db_ok = tokio::time::timeout(
        std::time::Duration::from_secs(2),
        db::query(
            r#"
            SELECT 1
            "#,
            &[],
        ),
    )
    .await
    .is_ok_and(|r| r.is_ok());
    let mut res = actix_web::HttpResponse::build(if db_ok {
        actix_web::http::StatusCode::OK
    } else {
        actix_web::http::StatusCode::SERVICE_UNAVAILABLE
    })
    .finish();
    res.headers_mut().insert(
        actix_web::http::header::CACHE_CONTROL,
        actix_web::http::header::HeaderValue::from_static("no-store"),
    );
    res
}

// La doc de la spec vive una sola vez acá; GET y HEAD la comparten.
const HEALTH_DOCS: &str = "`200` si la base responde, `503` si no. En ambos casos devuelve el mismo objeto para diagnosticar.";
const HEALTH_RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 200,
        schema: "Health",
        about: "Servicio y base operativos.",
        example: Some(
            r#"{"status":"ok","service":"posta-backend","version":"0.1.0","uptime_s":513,"db":{"status":"ok","latency_ms":1,"error":null}}"#,
        ),
    },
    DocResponse {
        code: 503,
        schema: "Health",
        about: "La base no responde; el servicio sigue vivo.",
        example: Some(
            r#"{"status":"degraded","service":"posta-backend","version":"0.1.0","uptime_s":513,"db":{"status":"error","latency_ms":null,"error":"timeout"}}"#,
        ),
    },
];

/// Registra `GET /` y su alias `HEAD /` en el registro único. Son dos Entry
/// porque monitorean distinto (con cuerpo / sin cuerpo), pero documentan uno:
/// por eso este archivo expone `routes()` y no `route()`.
pub fn routes() -> Vec<Entry> {
    vec![
        endpoint(
            Method::Get,
            "/",
            Access::Public,
            "Salud del servicio y la base",
            "salud",
            Some(HEALTH_DOCS),
            None,
            None,
            HEALTH_RESPONSES,
            handle,
        ),
        endpoint(
            Method::Head,
            "/",
            Access::Public,
            "Salud del servicio y la base",
            "salud",
            Some(HEALTH_DOCS),
            None,
            None,
            HEALTH_RESPONSES,
            handle_head,
        ),
    ]
}
