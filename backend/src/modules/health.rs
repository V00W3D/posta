use std::sync::OnceLock;
use std::time::Instant;

use serde::Serialize;

use utoipa::ToSchema;

use crate::utils::db;
use crate::utils::error::AppError;
use crate::utils::res;
use crate::utils::routes::{Access, DocMeta, DocResponse, Method};
use crate::utils::routes::{Entry, endpoint};

/// Estado vivo del proceso, sin dependencias. Objeto plano para liveness.
#[derive(Serialize, ToSchema)]
pub struct Live {
    /// Estado general: siempre `ok` si el proceso responde.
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
}

/// Estado del servicio y la base. Objeto plano para readiness.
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

/// Liveness puro: proceso vivo, siempre 200 sin tocar la base ni ninguna
/// dependencia. Falla solo si el worker no responde.
pub async fn handle() -> impl actix_web::Responder {
    // Sin `mark_start()` previo (bug de arranque) el uptime va en 0 en vez
    // de panicar el worker: la salud nunca tira el servidor.
    let uptime = START.get().map(|s| s.elapsed().as_secs()).unwrap_or(0);
    let body = Live {
        status: "ok",
        service: "posta-backend",
        version: env!("CARGO_PKG_VERSION"),
        uptime_s: uptime,
    };
    let mut res = res::status(200).json(body);
    res.headers_mut().insert(
        actix_web::http::header::CACHE_CONTROL,
        actix_web::http::header::HeaderValue::from_static("no-store"),
    );
    res
}

/// Readiness: chequea la base (`SELECT 1` con 2 segundos de espera).
/// Responde 200 (`ok`) o 503 (`degraded`), con `Cache-Control: no-store`
/// para que los orquestadores vean siempre el estado actual.
pub async fn handle_ready() -> impl actix_web::Responder {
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
                AppError::Unavailable(_) => "timeout",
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
    // Sin `mark_start()` previo (bug de arranque) el uptime va en 0 en vez
    // de panicar el worker: la salud nunca tira el servidor.
    let uptime = START.get().map(|s| s.elapsed().as_secs()).unwrap_or(0);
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

/// Liveness sin cuerpo: `HEAD /` responde 200 sin tocar la base, igual que
/// `GET /` pero sin JSON.
pub async fn handle_head() -> impl actix_web::Responder {
    let mut res = actix_web::HttpResponse::Ok().finish();
    res.headers_mut().insert(
        actix_web::http::header::CACHE_CONTROL,
        actix_web::http::header::HeaderValue::from_static("no-store"),
    );
    res
}

// La doc de cada sonda vive una sola vez acá.
const LIVE_DOCS: &str = "Liveness: `200` siempre que el proceso responda. No toca la base ni dependencias: para saber si el proceso está vivo.";
const LIVE_RESPONSES: &[DocResponse] = &[DocResponse {
    code: 200,
    schema: "Live",
    about: "Proceso vivo.",
    example: Some(r#"{"status":"ok","service":"posta-backend","version":"0.1.0","uptime_s":513}"#),
}];
const READY_DOCS: &str = "Readiness: `200` si la base responde, `503` si no. En ambos casos devuelve el mismo objeto para diagnosticar. Para saber si atiende tráfico.";
const READY_RESPONSES: &[DocResponse] = &[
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

/// Registra `GET /` (liveness), su alias `HEAD /` (liveness sin cuerpo) y
/// `GET /lista` (readiness con chequeo de base) en el registro único.
pub fn routes() -> Vec<Entry> {
    vec![
        endpoint(
            Method::Get,
            "/",
            Access::Public,
            DocMeta {
                about: "Liveness: proceso vivo",
                tag: "salud",
                docs: Some(LIVE_DOCS),
                request: None,
                request_example: None,
                responses: LIVE_RESPONSES,
            },
            handle,
        ),
        endpoint(
            Method::Head,
            "/",
            Access::Public,
            DocMeta {
                about: "Liveness sin cuerpo",
                tag: "salud",
                docs: Some(LIVE_DOCS),
                request: None,
                request_example: None,
                responses: LIVE_RESPONSES,
            },
            handle_head,
        ),
        endpoint(
            Method::Get,
            "/lista",
            Access::Public,
            DocMeta {
                about: "Readiness: servicio y base",
                tag: "salud",
                docs: Some(READY_DOCS),
                request: None,
                request_example: None,
                responses: READY_RESPONSES,
            },
            handle_ready,
        ),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use actix_web::test;

    // Liveness no toca la base: responde 200 aun sin pool inicializado.
    #[actix_web::test]
    async fn liveness_sin_db() {
        let app =
            test::init_service(actix_web::App::new().route("/", actix_web::web::get().to(handle)))
                .await;
        let req = test::TestRequest::get().uri("/").to_request();
        let resp = test::call_service(&app, req).await;
        assert_eq!(resp.status(), actix_web::http::StatusCode::OK);
        let body = test::read_body(resp).await;
        let v: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(v["status"], "ok");
        assert_eq!(v["service"], "posta-backend");
        assert!(v.get("db").is_none());
    }

    // Readiness sin base: 503 con el objeto de diagnóstico.
    #[actix_web::test]
    async fn readiness_sin_db_503() {
        let app = test::init_service(
            actix_web::App::new().route("/lista", actix_web::web::get().to(handle_ready)),
        )
        .await;
        let req = test::TestRequest::get().uri("/lista").to_request();
        let resp = test::call_service(&app, req).await;
        assert_eq!(
            resp.status(),
            actix_web::http::StatusCode::SERVICE_UNAVAILABLE
        );
        let body = test::read_body(resp).await;
        let v: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(v["status"], "degraded");
        assert_eq!(v["db"]["status"], "error");
    }
}
