//! Controlador del tablero en vivo: declara `GET /tablero/vivo` (websocket).
//! Suscripción pública de solo lectura: no acepta órdenes, solo emite los
//! eventos del hub en memoria (las posiciones ya son públicas vía GET /postas).

use actix_web::{HttpRequest, HttpResponse, web};
use actix_ws::Message;
use futures_util::StreamExt as _;

use crate::modules::postas::services::vivo;
use crate::utils::error::AppError;
use crate::utils::routes::{Access, DocResponse, Entry, Method, RouteSpec};

/// Suscribe al WS del tablero y reemite cada evento del hub hasta el corte.
/// Solo lectura: los mensajes del cliente se ignoran (ping lo manda el server
/// cada 5s y si no hay pong en 10s se poda la conexión muerta).
async fn handler(
    req: HttpRequest,
    cuerpo: web::Payload,
) -> Result<HttpResponse, AppError> {
    let ip = req
        .connection_info()
        .realip_remote_addr()
        .unwrap_or("desconocida")
        .to_string();
    // Origen del handshake (R25 WS): sin Origin (no-navegador) pasa; con
    // Origin ajeno a la allowlist se rechaza antes de aceptar el socket.
    let origin = req
        .headers()
        .get(actix_web::http::header::ORIGIN)
        .and_then(|v| v.to_str().ok());
    if !crate::utils::config::get().origen_permitido(origin) {
        return Err(AppError::Forbidden);
    }
    if !crate::utils::limites::intentar_ws(&ip) {
        return Err(AppError::Unavailable("cupo de tablero en vivo agotado".to_string()));
    }
    let (resp, mut sesion, entrada) = match actix_ws::handle(&req, cuerpo) {
        Ok(t) => t,
        Err(_) => {
            crate::utils::limites::liberar_ws(&ip);
            return Err(AppError::Validation("no fue un handshake websocket válido".to_string()));
        }
    };
    // Tope de frame: el servidor ignora los mensajes del cliente, pero un
    // frame gigante igual cuesta memoria/CPU al agregarlo; 64 KiB sobra
    // para ping/pong/close y corta el abuso en el handshake del stream.
    let mut entrada = entrada.max_frame_size(64 * 1024);
    let mut rx = vivo::suscribir();
    // Presencia: el conteo lo da el hub (receiver_count + este lector).
    let n = vivo::suscriptos() + 1;
    vivo::presencia(n);
    let saludo = vivo::texto(&vivo::EventoTablero::Presencia { n });
    actix_web::rt::spawn(async move {
        // Unicast inicial: el recién conectado suele perderse el broadcast
        // (se suscribe después del envío), así arranca con conteo igual.
        let _ = sesion.text(saludo).await;
        // Heartbeat: si el cliente no responde pong en 10s se lo poda,
        // así el conteo de presencia no miente con conexiones muertas.
        let mut latido = tokio::time::interval(std::time::Duration::from_secs(5));
        latido.tick().await;
        let mut ultimo_pong = tokio::time::Instant::now();
        loop {
            tokio::select! {
                res = rx.recv() => {
                    match res {
                        Ok(ev) => {
                            let txt = vivo::texto(&ev);
                            if sesion.text(txt).await.is_err() {
                                break;
                            }
                        }
                        Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {
                            // El lector perdió eventos (cap 64): se le pide recarga
                            // explícita en vez de dejarlo a medio morir.
                            let txt = vivo::texto(&vivo::EventoTablero::Resync);
                            if sesion.text(txt).await.is_err() {
                                break;
                            }
                        }
                        Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                    }
                }
                _ = latido.tick() => {
                    if ultimo_pong.elapsed() > std::time::Duration::from_secs(10) {
                        break;
                    }
                    if sesion.ping(b"posta").await.is_err() {
                        break;
                    }
                }
                msg = entrada.next() => {
                    match msg {
                        Some(Ok(Message::Ping(b))) => {
                            if sesion.pong(&b).await.is_err() {
                                break;
                            }
                        }
                        Some(Ok(Message::Pong(_))) => {
                            ultimo_pong = tokio::time::Instant::now();
                        }
                        Some(Ok(Message::Close(_))) | None => break,
                        _ => {}
                    }
                }
            }
        }
        let _ = sesion.close(None).await;
    crate::utils::limites::liberar_ws(&ip);
    vivo::presencia(vivo::suscriptos());
    });
    Ok(resp)
}

const RESPONSES: &[DocResponse] = &[
    DocResponse {
        code: 101,
        schema: "",
        about: "Upgrade a websocket: a partir de ahí emite eventos `{v: 1, ts, seq, tipo, id?, actor?, x?, y?, n?}` (`v` versión del envelope, `ts` unix ms, `seq` secuencia monótona aditiva; el parser ignora desconocidos). Si el lector se atrasa (cap 64) recibe `{v, ts, seq, tipo: resync}` y recarga la lista.",
        example: None,
    },
    DocResponse {
        code: 400,
        schema: "ErrorEnvelope",
        about: "No fue un handshake websocket válido.",
        example: Some(r#"{"error":{"code":"VALIDATION","message":"Datos inválidos"}}"#),
    },
    DocResponse {
        code: 503,
        schema: "ErrorEnvelope",
        about: "Cupo WS lleno (500 global o 50 por IP): reintentar más tarde, los conectados siguen.",
        example: Some(r#"{"error":{"code":"UNAVAILABLE","message":"Error interno del servidor"}}"#),
    },
];

/// Arma la entrada de `GET /tablero/vivo`: pública, solo lectura.
pub fn route() -> Entry {
    (
        RouteSpec {
            method: Method::Get,
            path: "/tablero/vivo",
            module: None,
            access: Access::Public,
            about: "Tablero en vivo: websocket de eventos del tablero común",
            tag: "Postas",
            docs: Some("Suscripción pública de solo lectura: emite `{v: 1, ts, seq, tipo: movida|creada|resuelta|borrada, id, actor?, x?, y?}` cuando una posta se mueve, crea, resuelve o borra (`actor` es el username o null → el frente muestra «Alguien»), más `{v: 1, ts, seq, tipo: presencia, n}` con cuántos vecinos miran (throttle 1/s). `v` es la versión del envelope, `ts` el unix en ms e `seq` la secuencia monótona (aditivos). Si el lector se atrasa (cap 64, Lagged) recibe `{v, ts, seq, tipo: resync}` y recarga la lista (los frentes viejos lo ignoran sin romperse). No acepta órdenes."),
            request: None,
            request_example: None,
            responses: RESPONSES,
        },
        web::get().to(handler),
    )
}
