//! Topes operativos del backend: timeouts HTTP y cupo del WS en vivo.
//! Los valores viven acá para que el middleware, el controlador y el ADR
//! hablen del mismo número; sin dependencias ni config nueva.

use std::collections::HashMap;
use std::future::{Ready, ready};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

use actix_web::Error;
use actix_web::dev::{Service, ServiceRequest, ServiceResponse, Transform, forward_ready};

/// Timeout general por request: corta handlers colgados (DB trabada, etc.).
/// 30s deja margen a cualquier endpoint normal (ms) sin colgar workers.
pub const TIMEOUT_SECS: u64 = 30;
/// Timeout de voz: la transcripción Whisper tiny local puede tardar ~1 min.
pub const TIMEOUT_VOZ_SECS: u64 = 120;
/// Prefijo de la ruta de voz (única con timeout largo).
pub const VOZ_PREFIJO: &str = "/voz/";
/// Tope global de suscriptores WS al hub (más allá se rechaza el handshake).
pub const WS_MAX_GLOBAL: usize = 500;
/// Tope de WS por IP (evita que un solo cliente agote el cupo global).
pub const WS_MAX_POR_IP: usize = 50;

/// Contador global de WS activos (se incrementa al aceptar, se libera al cerrar).
static WS_ACTIVOS: AtomicUsize = AtomicUsize::new(0);
/// Conteo por IP (mutex simple: solo se toca en handshake/cierre, no en hot path).
static WS_POR_IP: Mutex<Option<HashMap<String, usize>>> = Mutex::new(None);

/// Intenta reservar un slot WS para `ip`: si hay cupo global y por IP lo
/// ocupa y devuelve true; si no, devuelve false sin tocar nada (el handshake
/// se rechaza con 503 y los viejos siguen).
pub fn intentar_ws(ip: &str) -> bool {
    if WS_ACTIVOS.load(Ordering::SeqCst) >= WS_MAX_GLOBAL {
        return false;
    }
    let mut g = WS_POR_IP.lock().unwrap_or_else(|e| e.into_inner());
    let mapa = g.get_or_insert_with(HashMap::new);
    let n = mapa.get(ip).copied().unwrap_or(0);
    if n >= WS_MAX_POR_IP {
        return false;
    }
    // Re-chequeo global bajo lock por si dos handshakes corrieron juntos.
    if WS_ACTIVOS.load(Ordering::SeqCst) >= WS_MAX_GLOBAL {
        return false;
    }
    mapa.insert(ip.to_string(), n + 1);
    WS_ACTIVOS.fetch_add(1, Ordering::SeqCst);
    true
}

/// Libera un slot WS de `ip` al cerrar la conexión (nunca resta bajo cero).
pub fn liberar_ws(ip: &str) {
    let mut g = WS_POR_IP.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(mapa) = g.as_mut()
        && let Some(n) = mapa.get(ip).copied()
    {
        if n <= 1 {
            mapa.remove(ip);
        } else {
            mapa.insert(ip.to_string(), n - 1);
        }
    }
    // Saturante a propósito: liberar de más (doble close) no resta bajo cero;
    // el desbalance se nota en presencia, no con un panic en el hot path.
    WS_ACTIVOS
        .fetch_update(Ordering::SeqCst, Ordering::SeqCst, |n| {
            Some(n.saturating_sub(1))
        })
        .ok();
}

/// Cuántos WS hay activos ahora (para tests y presencia).
pub fn ws_activos() -> usize {
    WS_ACTIVOS.load(Ordering::SeqCst)
}

/// Timeout por request: voz 120s, resto 30s. Al vencer responde 503 con el
/// envelope conocido (sin error nuevo); las respuestas normales no cambian.
pub struct Timeouts;

impl<S, B> Transform<S, ServiceRequest> for Timeouts
where
    S: Service<ServiceRequest, Response = ServiceResponse<B>, Error = Error>,
    S::Future: 'static,
    B: 'static,
{
    type Response = ServiceResponse<B>;
    type Error = Error;
    type Transform = TimeoutsMiddleware<S>;
    type InitError = ();
    type Future = Ready<Result<Self::Transform, Self::InitError>>;

    fn new_transform(&self, service: S) -> Self::Future {
        ready(Ok(TimeoutsMiddleware { service }))
    }
}

/// Servicio interno: envuelve el futuro del handler en `tokio::time::timeout`.
pub struct TimeoutsMiddleware<S> {
    service: S,
}

impl<S, B> Service<ServiceRequest> for TimeoutsMiddleware<S>
where
    S: Service<ServiceRequest, Response = ServiceResponse<B>, Error = Error>,
    S::Future: 'static,
    B: 'static,
{
    type Response = ServiceResponse<B>;
    type Error = Error;
    type Future =
        futures_util::future::LocalBoxFuture<'static, Result<Self::Response, Self::Error>>;

    forward_ready!(service);

    fn call(&self, req: ServiceRequest) -> Self::Future {
        let secs = if req.path().starts_with(VOZ_PREFIJO) {
            TIMEOUT_VOZ_SECS
        } else {
            TIMEOUT_SECS
        };
        let fut = self.service.call(req);
        Box::pin(async move {
            match tokio::time::timeout(std::time::Duration::from_secs(secs), fut).await {
                Ok(res) => res,
                Err(_) => Err(crate::utils::error::AppError::Unavailable(
                    "request excedió el timeout".to_string(),
                )
                .into()),
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Los timeouts documentados no se cambian sin actualizar el ADR-0009.
    #[test]
    fn timeouts_con_valores_documentados() {
        assert_eq!(TIMEOUT_SECS, 30);
        assert_eq!(TIMEOUT_VOZ_SECS, 120);
    }

    // Los topes WS documentados no se cambian sin actualizar el ADR-0009.
    #[test]
    fn topes_ws_con_valores_documentados() {
        assert_eq!(WS_MAX_GLOBAL, 500);
        assert_eq!(WS_MAX_POR_IP, 50);
    }

    // Candado para que los tests con contador global no se pisen entre sí.
    static TEST_MTX: Mutex<()> = Mutex::new(());
    // El cupo por IP frena a un solo cliente antes que el global.
    #[test]
    fn cupo_por_ip_rechaza_sin_tocar_global() {
        let _lock = TEST_MTX.lock().unwrap_or_else(|e| e.into_inner());
        let ip = format!("test-ip-cupo-{}", uuid::Uuid::new_v4());
        let base = ws_activos();
        for _ in 0..WS_MAX_POR_IP {
            assert!(intentar_ws(&ip));
        }
        assert!(!intentar_ws(&ip));
        assert_eq!(ws_activos(), base + WS_MAX_POR_IP);
        for _ in 0..WS_MAX_POR_IP {
            liberar_ws(&ip);
        }
        assert_eq!(ws_activos(), base);
    }

    // Liberar sin reservar no resta bajo cero ni rompe el contador.
    #[test]
    fn liberar_sin_reserva_no_resta() {
        let _lock = TEST_MTX.lock().unwrap_or_else(|e| e.into_inner());
        let base = ws_activos();
        liberar_ws(&format!("test-ip-fantasma-{}", uuid::Uuid::new_v4()));
        assert_eq!(ws_activos(), base);
    }
}
