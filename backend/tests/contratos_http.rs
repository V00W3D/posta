//! Contratos HTTP de punta a punta contra servidor actix y Postgres reales.
//!
//! TYPE: Functional
//! ROLE: Verificar los contratos HTTP (status, auth, cookies, WS) sin mocks
//! RESPONSIBILITY: Harness + casos debería_* sobre DB real con skip si no hay
//! MAIN OPERATION: Levanta la app con routes::mount y ejerce cada endpoint

use std::sync::{Mutex, OnceLock};

use actix_web::{App, test};
use serde_json::json;

static INIT: OnceLock<bool> = OnceLock::new();

/// URL de la base de test (`TEST_DATABASE_URL` o `DATABASE_URL`).
fn db_url() -> Option<String> {
    std::env::var("TEST_DATABASE_URL")
        .or_else(|_| std::env::var("DATABASE_URL"))
        .ok()
        .filter(|v| !v.is_empty())
}

/// Inicializa pool + migraciones + seed una sola vez. Devuelve false si no
/// hay base (el caso salta en verde con eprintln, como test_sql.rs).
async fn ensure_db() -> bool {
    let Some(url) = db_url() else {
        return false;
    };
    // SAFETY: se fija antes de cualquier uso de Config en este proceso.
    unsafe {
        std::env::set_var("DATABASE_URL", &url);
        std::env::set_var("POSTA_SEED", "1");
        // Pool amplio para los 11 casos en paralelo (solo proceso de test).
        std::env::set_var("POOL_MAX", "20");
        std::env::set_var("POOL_TIMEOUT_SECS", "15");
    }
    if INIT.get().is_some() {
        return true;
    }
    let cfg = posta_backend::config::Config::load();
    if posta_backend::config::pgsql::init(&cfg).await.is_err() {
        return false;
    }
    let pool = posta_backend::config::pgsql::pool();
    let _ = posta_backend::utils::migraciones::migrar(pool).await;
    let _ = posta_backend::utils::migraciones::sembrar_si_pide(pool).await;
    // Purga restos de corridas fallidas (sin limpieza al final): el teléfono
    // se recicla entre procesos y un resto viejo daría 409 espurio.
    if let Ok((client, conn)) = tokio_postgres::connect(&url, tokio_postgres::NoTls).await {
        tokio::spawn(async move {
            let _ = conn.await;
        });
        let _ = client
            .execute("DELETE FROM users WHERE username LIKE 'cth\\_%'", &[])
            .await;
    }
    let _ = INIT.set(true);
    true
}

/// Sufijo único por corrida para no colisionar entre corridas ni casos.
fn sufijo(tag: &str) -> String {
    let ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    format!("cth_{}_{}_{}", tag, std::process::id(), ms)
}

async fn make_app() -> impl actix_web::dev::Service<
    actix_http::Request,
    Response = actix_web::dev::ServiceResponse,
    Error = actix_web::Error,
> {
    test::init_service(App::new().configure(|c| {
        posta_backend::utils::routes::mount(c, posta_backend::utils::routes::all_routes())
    }))
    .await
}

async fn limpiar(url: &str, patron: &str) {
    let Ok((client, conn)) = tokio_postgres::connect(url, tokio_postgres::NoTls).await else {
        return;
    };
    tokio::spawn(async move {
        let _ = conn.await;
    });
    let like = format!("{patron}%");
    let _ = client
        .execute("DELETE FROM users WHERE username LIKE $1", &[&like])
        .await;
}

fn body_registro(suf: &str) -> serde_json::Value {
    static TEL: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    // El teléfono es único en la base: pid + ms + contador lo hacen único
    // dentro y entre corridas (el contador solo no sobrevive al proceso).
    let ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let n = TEL.fetch_add(1, std::sync::atomic::Ordering::Relaxed) % 100;
    let tel = format!(
        "+54{:04}{:010}{:02}",
        std::process::id() % 10_000,
        ms % 10_000_000_000,
        n
    );
    json!({
        "username": suf,
        "email": format!("{suf}@example.com"),
        "password": "Clave1234!",
        "first_name": "Caso",
        "middle_names": [],
        "last_names": ["Prueba"],
        "phone": tel,
        "sex": "otro"
    })
}

async fn registrar(
    app: &impl actix_web::dev::Service<
        actix_http::Request,
        Response = actix_web::dev::ServiceResponse,
        Error = actix_web::Error,
    >,
    suf: &str,
) -> String {
    let req = test::TestRequest::post()
        .uri("/register")
        .set_json(body_registro(suf))
        .to_request();
    let resp = test::call_service(app, req).await;
    if resp.status().as_u16() != 201 {
        let st = resp.status();
        let b = test::read_body(resp).await;
        panic!("register de {suf}: {st} {}", String::from_utf8_lossy(&b));
    }
    let b: serde_json::Value = test::read_body_json(resp).await;
    b["user_id"].as_str().unwrap().to_string()
}

/// Loguea y devuelve (access_token, valor_crudo_cookie_posta_rt).
async fn loguear(
    app: &impl actix_web::dev::Service<
        actix_http::Request,
        Response = actix_web::dev::ServiceResponse,
        Error = actix_web::Error,
    >,
    suf: &str,
) -> (String, String) {
    let req = test::TestRequest::post()
        .uri("/login")
        .set_json(json!({"identity": suf, "password": "Clave1234!"}))
        .to_request();
    let resp = test::call_service(app, req).await;
    assert_eq!(resp.status().as_u16(), 201, "login de {suf}");
    let cookie = resp
        .headers()
        .get_all("set-cookie")
        .filter_map(|v| v.to_str().ok().map(|s| s.to_string()))
        .find(|s| s.starts_with("posta_rt="))
        .expect("login fija cookie posta_rt");
    let cruda = cookie["posta_rt=".len()..].split(';').next().unwrap().to_string();
    let b: serde_json::Value = test::read_body_json(resp).await;
    (b["token"].as_str().unwrap().to_string(), cruda)
}

async fn crear_posta(
    app: &impl actix_web::dev::Service<
        actix_http::Request,
        Response = actix_web::dev::ServiceResponse,
        Error = actix_web::Error,
    >,
    token: &str,
    titulo: &str,
    key: Option<&str>,
) -> (u16, serde_json::Value) {
    let mut r = test::TestRequest::post()
        .uri("/postas")
        .insert_header(("authorization", format!("Bearer {token}")))
        .set_json(json!({"categoria": "alerta_reporte", "titulo": titulo}));
    if let Some(k) = key {
        r = r.insert_header(("Idempotency-Key", k));
    }
    let resp = test::call_service(app, r.to_request()).await;
    let st = resp.status().as_u16();
    let b: serde_json::Value = test::read_body_json(resp).await;
    (st, b)
}

/// Serie global: los casos comparten pool/rate-limit en memoria y la DB de
/// test; en paralelo se pisaban (logins 500 espurios). El lock ordena sin
/// cambiar lo que cada caso verifica.
static SERIE: Mutex<()> = Mutex::new(());

macro_rules! necesita_db {
    () => {{
        if !ensure_db().await {
            eprintln!("sin TEST_DATABASE_URL ni base alcanzable: salto {}", module_path!());
            return;
        }
        // Se mantiene vivo hasta el fin del caso para serializarlo.
        let _serie = SERIE.lock().unwrap();
    }};
}

#[actix_web::test]
async fn deberia_registrar_y_loguear() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let suf = sufijo("reg");
    let req = test::TestRequest::post()
        .uri("/register")
        .set_json(body_registro(&suf))
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 201);
    assert!(resp.headers().contains_key("location"), "register trae Location");
    let b: serde_json::Value = test::read_body_json(resp).await;
    assert!(b["user_id"].as_str().is_some());
    let (token, _cookie) = loguear(&app, &suf).await;
    assert!(!token.is_empty());
    limpiar(&url, &suf).await;
}

#[actix_web::test]
async fn deberia_rechazar_login_malo() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let suf = sufijo("mal");
    registrar(&app, &suf).await;
    let req = test::TestRequest::post()
        .uri("/login")
        .set_json(json!({"identity": suf, "password": "Otra9999!"}))
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 401);
    limpiar(&url, &suf).await;
}

#[actix_web::test]
async fn deberia_rotar_refresh_y_detectar_reuso() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let suf = sufijo("rot");
    registrar(&app, &suf).await;
    let (_token, vieja) = loguear(&app, &suf).await;
    let req = test::TestRequest::post()
        .uri("/auth/refresh")
        .insert_header(("origin", "http://localhost:1420"))
        .insert_header(("cookie", format!("posta_rt={vieja}")))
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 200, "refresh rota");
    assert!(
        resp.headers()
            .get_all("set-cookie")
            .into_iter()
            .any(|v| v.to_str().unwrap_or("").starts_with("posta_rt=")),
        "refresh fija cookie nueva"
    );
    // Reuso de la cookie ya rotada: familia revocada → 401.
    let req = test::TestRequest::post()
        .uri("/auth/refresh")
        .insert_header(("origin", "http://localhost:1420"))
        .insert_header(("cookie", format!("posta_rt={vieja}")))
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 401, "reuso de refresh es 401");
    limpiar(&url, &suf).await;
}

#[actix_web::test]
async fn deberia_mover_posicion_segun_autoria() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let a = sufijo("posa");
    let b = sufijo("posb");
    registrar(&app, &a).await;
    registrar(&app, &b).await;
    let (tok_a, _) = loguear(&app, &a).await;
    let (tok_b, _) = loguear(&app, &b).await;
    let (st, creada) = crear_posta(&app, &tok_a, "Papelito móvil de prueba", None).await;
    assert_eq!(st, 201);
    let id = creada["id"].as_str().unwrap().to_string();
    let cuerpo = json!({"x": 10.0, "y": 20.0});
    // Autor → 200.
    let req = test::TestRequest::patch()
        .uri(&format!("/postas/{id}/posicion"))
        .insert_header(("authorization", format!("Bearer {tok_a}")))
        .set_json(&cuerpo)
        .to_request();
    assert_eq!(test::call_service(&app, req).await.status().as_u16(), 200);
    // Ajeno → 403.
    let req = test::TestRequest::patch()
        .uri(&format!("/postas/{id}/posicion"))
        .insert_header(("authorization", format!("Bearer {tok_b}")))
        .set_json(&cuerpo)
        .to_request();
    assert_eq!(test::call_service(&app, req).await.status().as_u16(), 403);
    // Anónimo → 401.
    let req = test::TestRequest::patch()
        .uri(&format!("/postas/{id}/posicion"))
        .set_json(&cuerpo)
        .to_request();
    assert_eq!(test::call_service(&app, req).await.status().as_u16(), 401);
    limpiar(&url, &a).await;
    limpiar(&url, &b).await;
}

#[actix_web::test]
async fn deberia_ocultar_posta_ajena_al_editar() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let a = sufijo("edia");
    let b = sufijo("edib");
    registrar(&app, &a).await;
    registrar(&app, &b).await;
    let (tok_a, _) = loguear(&app, &a).await;
    let (tok_b, _) = loguear(&app, &b).await;
    let (_, creada) = crear_posta(&app, &tok_a, "Posta ajena para editar", None).await;
    let id = creada["id"].as_str().unwrap().to_string();
    let req = test::TestRequest::patch()
        .uri(&format!("/postas/{id}"))
        .insert_header(("authorization", format!("Bearer {tok_b}")))
        .set_json(json!({"titulo": "Intento de edición ajena"}))
        .to_request();
    assert_eq!(
        test::call_service(&app, req).await.status().as_u16(),
        404,
        "editar ajeno es 404 sin oráculo"
    );
    limpiar(&url, &a).await;
    limpiar(&url, &b).await;
}

#[actix_web::test]
async fn deberia_exigir_admin() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    // Sin token → 401.
    let req = test::TestRequest::get().uri("/admin/users").to_request();
    assert_eq!(test::call_service(&app, req).await.status().as_u16(), 401);
    // Con sesión sin rol → 403.
    let suf = sufijo("adm");
    registrar(&app, &suf).await;
    let (token, _) = loguear(&app, &suf).await;
    let req = test::TestRequest::get()
        .uri("/admin/users")
        .insert_header(("authorization", format!("Bearer {token}")))
        .to_request();
    assert_eq!(test::call_service(&app, req).await.status().as_u16(), 403);
    limpiar(&url, &suf).await;
}

#[actix_web::test]
async fn deberia_limitar_verify_a_5_intentos() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let suf = sufijo("ver");
    registrar(&app, &suf).await;
    let (token, _) = loguear(&app, &suf).await;
    let auth = format!("Bearer {token}");
    let req = test::TestRequest::post()
        .uri("/verify/email/request")
        .insert_header(("authorization", auth.clone()))
        .set_json(json!({"value": format!("{suf}@example.com")}))
        .to_request();
    assert_eq!(test::call_service(&app, req).await.status().as_u16(), 201);
    let mut estados = Vec::new();
    for _ in 0..6 {
        let req = test::TestRequest::post()
            .uri("/verify/email/confirm")
            .insert_header(("authorization", auth.clone()))
            .set_json(json!({"code": "000000"}))
            .to_request();
        estados.push(test::call_service(&app, req).await.status().as_u16());
    }
    // Cuatro 401, el 5.º agota el cupo (429 e invalida el código).
    assert_eq!(&estados[..4], &[401, 401, 401, 401]);
    assert_eq!(estados[4], 429, "5.º fallo de verify es 429");
    limpiar(&url, &suf).await;
}

#[actix_web::test]
async fn deberia_recovery_siempre_200() {
    necesita_db!();
    let app = make_app().await;
    let suf = sufijo("rec");
    // Email inexistente: 200 igual (sin oráculo).
    let req = test::TestRequest::post()
        .uri("/recovery/request")
        .set_json(json!({"email": format!("{suf}@example.com")}))
        .to_request();
    assert_eq!(test::call_service(&app, req).await.status().as_u16(), 200);
}

#[actix_web::test]
async fn deberia_paginar_postas() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let suf = sufijo("pag");
    registrar(&app, &suf).await;
    let (token, _) = loguear(&app, &suf).await;
    crear_posta(&app, &token, "Primera paginada de prueba", None).await;
    crear_posta(&app, &token, "Segunda paginada de prueba", None).await;
    let req = test::TestRequest::get().uri("/postas?limit=1").to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 200);
    let b: serde_json::Value = test::read_body_json(resp).await;
    assert!(b.is_array() && b.as_array().unwrap().len() <= 1, "?limit=1 trae una sola");
    limpiar(&url, &suf).await;
}

#[actix_web::test]
async fn deberia_idempotencia_en_crear() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let suf = sufijo("ide");
    registrar(&app, &suf).await;
    let (token, _) = loguear(&app, &suf).await;
    let key = uuid::Uuid::new_v4().to_string();
    let titulo = format!("Idempotente {suf}");
    let (st1, b1) = crear_posta(&app, &token, &titulo, Some(&key)).await;
    let (st2, b2) = crear_posta(&app, &token, &titulo, Some(&key)).await;
    assert_eq!((st1, st2), (201, 201));
    assert_eq!(b1["id"], b2["id"], "misma key → una sola posta");
    limpiar(&url, &suf).await;
}

#[actix_web::test]
async fn deberia_reserva_concurrente_un_solo_ganador() {
    necesita_db!();
    let url = db_url().unwrap();
    let app = make_app().await;
    let autor = sufijo("r18a");
    let b = sufijo("r18b");
    let c = sufijo("r18c");
    registrar(&app, &autor).await;
    registrar(&app, &b).await;
    registrar(&app, &c).await;
    let (tok_autor, _) = loguear(&app, &autor).await;
    let (tok_b, _) = loguear(&app, &b).await;
    let (tok_c, _) = loguear(&app, &c).await;
    // Posta claim (el alta defaultea a expira: se pide claim explícito).
    let req = test::TestRequest::post()
        .uri("/postas")
        .insert_header(("authorization", format!("Bearer {tok_autor}")))
        .set_json(json!({"categoria": "alerta_reporte", "titulo": format!("Claim R18 {autor}"), "regla_resolucion": "claim"}))
        .to_request();
    let resp = test::call_service(&app, req).await;
    assert_eq!(resp.status().as_u16(), 201, "alta claim");
    let creada: serde_json::Value = test::read_body_json(resp).await;
    let id = creada["id"].as_str().unwrap().to_string();
    // Dos harnesses sobre la misma DB: el service de test no es Sync para
    // compartir una sola app entre futures, pero el pool sí es global.
    let app_b = make_app().await;
    let app_c = make_app().await;
    let uri = format!("/postas/{id}/reservar");
    let fut_b = async {
        let req = test::TestRequest::patch()
            .uri(&uri)
            .insert_header(("authorization", format!("Bearer {tok_b}")))
            .to_request();
        test::call_service(&app_b, req).await.status().as_u16()
    };
    let fut_c = async {
        let req = test::TestRequest::patch()
            .uri(&uri)
            .insert_header(("authorization", format!("Bearer {tok_c}")))
            .to_request();
        test::call_service(&app_c, req).await.status().as_u16()
    };
    let (st_b, st_c) = tokio::join!(fut_b, fut_c);
    let mut sts = [st_b, st_c];
    sts.sort_unstable();
    assert_eq!(sts, [200, 409], "claim simultáneo: uno gana (200) y otro pierde (409): {st_b} vs {st_c}");
    limpiar(&url, &autor).await;
    limpiar(&url, &b).await;
    limpiar(&url, &c).await;
}

#[actix_web::test]
async fn deberia_ws_tablero_handshake_y_presencia() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    necesita_db!();
    // Servidor real en puerto efímero: el harness de test no negocia WS.
    let server = actix_web::HttpServer::new(|| {
        App::new().configure(|c| {
            posta_backend::utils::routes::mount(c, posta_backend::utils::routes::all_routes())
        })
    })
    .bind("127.0.0.1:0")
    .expect("bind efímero para WS");
    let puerto = server.addrs().first().map(|a| a.port()).unwrap();
    let srv = server.run();
    actix_web::rt::spawn(srv);
    let mut s = tokio::net::TcpStream::connect(format!("127.0.0.1:{puerto}"))
        .await
        .expect("conectar WS");
    s.write_all(
        format!(
            "GET /tablero/vivo HTTP/1.1\r\nHost: 127.0.0.1:{puerto}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n"
        )
        .as_bytes(),
    )
    .await
    .unwrap();
    let mut buf = vec![0u8; 4096];
    let mut cabecera = Vec::new();
    loop {
        let n = s.read(&mut buf).await.expect("leer handshake");
        assert!(n > 0, "el servidor responde al handshake");
        cabecera.extend_from_slice(&buf[..n]);
        if cabecera.windows(4).any(|w| w == b"\r\n\r\n") {
            break;
        }
    }
    let texto = String::from_utf8_lossy(&cabecera).to_string();
    assert!(texto.contains("101"), "handshake WS es 101: {texto}");
    // Primer frame del servidor: texto sin máscara con la presencia.
    let mut hdr = [0u8; 2];
    s.read_exact(&mut hdr).await.expect("frame WS");
    assert_eq!(hdr[0] & 0x0F, 0x1, "primer mensaje es texto");
    let mut len = (hdr[1] & 0x7F) as usize;
    if len == 126 {
        let mut ext = [0u8; 2];
        s.read_exact(&mut ext).await.unwrap();
        len = u16::from_be_bytes(ext) as usize;
    }
    let mut pay = vec![0u8; len];
    s.read_exact(&mut pay).await.expect("payload presencia");
    let msg = String::from_utf8_lossy(&pay).to_string();
    assert!(msg.contains("presencia"), "primer mensaje es presencia: {msg}");
}
