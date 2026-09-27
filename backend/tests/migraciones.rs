// Tests de migraciones 0001-0004 contra DB real (TEST_DATABASE_URL/DATABASE_URL).
// Sin DB: skip en verde con eprintln (patrón de tests/test_sql.rs).
// Solo toca backend/tests/: no toca producto.

use tokio_postgres::NoTls;

/// Los 5 tests tocan el mismo esquema: van en serie, no en paralelo.
static SERIE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

const UP_0001: &str = include_str!("../sql/migraciones/0001_base.up.sql");
const UP_0002: &str = include_str!("../sql/migraciones/0002_sesiones.up.sql");
const UP_0003: &str = include_str!("../sql/migraciones/0003_indices.up.sql");
const DOWN_0003: &str = include_str!("../sql/migraciones/0003_indices.down.sql");
const UP_0004: &str = include_str!("../sql/migraciones/0004_quitar_reserva.up.sql");
const DOWN_0004: &str = include_str!("../sql/migraciones/0004_quitar_reserva.down.sql");

const INDICES_0003: &[&str] = &[
    "idx_postas_author",
    "idx_postas_feed",
    "idx_user_names_user",
    "idx_users_created",
    "idx_borradores_autor",
    "idx_devices_tipo",
];

fn db_url() -> Option<String> {
    std::env::var("TEST_DATABASE_URL")
        .or_else(|_| std::env::var("DATABASE_URL"))
        .ok()
}

async fn conectar() -> Option<tokio_postgres::Client> {
    let url = db_url()?;
    let (client, conn) = tokio_postgres::connect(&url, NoTls).await.ok()?;
    tokio::spawn(async move {
        let _ = conn.await;
    });
    Some(client)
}

fn unico(prefijo: &str) -> String {
    // Datos únicos por corrida: prefijo + timestamp + pid, sin espacios.
    format!(
        "{}_{}_{}",
        prefijo,
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0),
        std::process::id()
    )
    .chars()
    .take(20)
    .collect()
}

/// Mensaje + constraint del error de Postgres (no solo "db error").
fn detalle(err: &tokio_postgres::Error) -> String {
    match err.as_db_error() {
        Some(db) => format!(
            "{} | constraint={:?} | code={:?}",
            db.message(),
            db.constraint(),
            db.code()
        ),
        None => err.to_string(),
    }
}
async fn indice_existe(c: &tokio_postgres::Client, nombre: &str) -> bool {
    let fila = c
        .query_one("SELECT to_regclass($1) IS NOT NULL", &[&nombre])
        .await
        .unwrap();
    fila.get(0)
}

async fn asegurar_ups(c: &tokio_postgres::Client) {
    c.batch_execute("CREATE TABLE IF NOT EXISTS migraciones (version INTEGER PRIMARY KEY, aplicada_at TIMESTAMPTZ NOT NULL DEFAULT now())").await.unwrap();
    c.batch_execute(UP_0001).await.unwrap();
    c.batch_execute(UP_0002).await.unwrap();
    c.batch_execute(UP_0003).await.unwrap();
    for v in [1, 2, 3] {
        c.execute(
            "INSERT INTO migraciones (version) VALUES ($1) ON CONFLICT DO NOTHING",
            &[&v],
        )
        .await
        .unwrap();
    }
}

#[tokio::test]
async fn deberia_aplicar_up_y_verificar_tablas_e_indices() {
    let Some(c) = conectar().await else {
        eprintln!(
            "sin TEST_DATABASE_URL ni DATABASE_URL: salto deberia_aplicar_up_y_verificar_tablas_e_indices"
        );
        return;
    };
    let _serie = SERIE.lock().await;
    asegurar_ups(&c).await;
    // Tabla migraciones con las 3 versiones registradas.
    let n: i64 = c
        .query_one(
            "SELECT COUNT(*) FROM migraciones WHERE version IN (1, 2, 3)",
            &[],
        )
        .await
        .unwrap()
        .get(0);
    assert_eq!(n, 3, "migraciones debe registrar 0001-0003");
    // Tablas base existen.
    for t in [
        "users",
        "postas",
        "sessions",
        "refresh_tokens",
        "migraciones",
    ] {
        let existe: bool = c
            .query_one("SELECT to_regclass($1) IS NOT NULL", &[&t])
            .await
            .unwrap()
            .get(0);
        assert!(existe, "tabla {t} debe existir tras el up");
    }
    // Los 6 índices nuevos de 0003 existen.
    for idx in INDICES_0003 {
        assert!(
            indice_existe(&c, idx).await,
            "índice {idx} debe existir tras el up de 0003"
        );
    }
}

#[tokio::test]
async fn deberia_revertir_0003_y_restaurar_sus_indices() {
    let Some(c) = conectar().await else {
        eprintln!(
            "sin TEST_DATABASE_URL ni DATABASE_URL: salto deberia_revertir_0003_y_restaurar_sus_indices"
        );
        return;
    };
    let _serie = SERIE.lock().await;
    asegurar_ups(&c).await;
    // Down de 0003: quita sus índices.
    c.batch_execute(DOWN_0003).await.unwrap();
    c.execute("DELETE FROM migraciones WHERE version = 3", &[])
        .await
        .unwrap();
    for idx in INDICES_0003 {
        assert!(
            !indice_existe(&c, idx).await,
            "índice {idx} no debe existir tras el down de 0003"
        );
    }
    // Up de 0003: los restaura (rollback testeado).
    c.batch_execute(UP_0003).await.unwrap();
    c.execute(
        "INSERT INTO migraciones (version) VALUES (3) ON CONFLICT DO NOTHING",
        &[],
    )
    .await
    .unwrap();
    for idx in INDICES_0003 {
        assert!(
            indice_existe(&c, idx).await,
            "índice {idx} debe volver tras el up de 0003"
        );
    }
}

/// Prepara rol + usuario + categoría únicos; devuelve (role_id, user_id, categoria_id).
async fn sembrar_base(
    c: &tokio_postgres::Client,
    tag: &str,
) -> (uuid::Uuid, uuid::Uuid, uuid::Uuid) {
    let rol: uuid::Uuid = c
        .query_one(
            "INSERT INTO roles (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id",
            &[&format!("t_{tag}")],
        )
        .await
        .unwrap()
        .get(0);
    let email = format!("{tag}@t.test");
    let user: uuid::Uuid = c
        .query_one(
            "INSERT INTO users (username, pass_hash, email, role_id) VALUES ($1, 'x', $2, $3) RETURNING id",
            &[&tag, &email, &rol],
        )
        .await
        .unwrap()
        .get(0);
    let cat: uuid::Uuid = c
        .query_one(
            "INSERT INTO categorias (slug, label_es, label_en, accent_hex, icon) VALUES ($1, 'T', 'T', '#112233', 'x') RETURNING id",
            &[&tag.to_lowercase()],
        )
        .await
        .unwrap()
        .get(0);
    (rol, user, cat)
}

async fn limpiar(
    c: &tokio_postgres::Client,
    user: &uuid::Uuid,
    cat: &uuid::Uuid,
    rol: &uuid::Uuid,
) {
    c.execute("DELETE FROM postas WHERE author_id = $1", &[user])
        .await
        .ok();
    c.execute("DELETE FROM users WHERE id = $1", &[user])
        .await
        .ok();
    c.execute("DELETE FROM categorias WHERE id = $1", &[cat])
        .await
        .ok();
    c.execute("DELETE FROM roles WHERE id = $1", &[rol])
        .await
        .ok();
}

async fn columna_reserva_existe(c: &tokio_postgres::Client) -> bool {
    let n: i64 = c
        .query_one(
            "SELECT COUNT(*) FROM information_schema.columns WHERE table_name = 'postas' AND column_name IN ('reservada_por', 'reservada_at')",
            &[],
        )
        .await
        .unwrap()
        .get(0);
    n > 0
}

#[tokio::test]
async fn deberia_quitar_y_restaurar_columnas_de_reserva_0004() {
    let Some(c) = conectar().await else {
        eprintln!(
            "sin TEST_DATABASE_URL ni DATABASE_URL: salto deberia_quitar_y_restaurar_columnas_de_reserva_0004"
        );
        return;
    };
    let _serie = SERIE.lock().await;
    asegurar_ups(&c).await;
    // Up de 0004: suelta las columnas y la vista pierde `reservada`.
    c.batch_execute(UP_0004).await.unwrap();
    assert!(
        !columna_reserva_existe(&c).await,
        "reservada_por/at no deben existir tras el up de 0004"
    );
    let n: i64 = c
        .query_one("SELECT COUNT(*) FROM v_postas_activas", &[])
        .await
        .unwrap()
        .get(0);
    assert!(n >= 0, "la vista sin reservada debe seguir legible");
    // Down de 0004: restaura columnas y vista (rollback testeado).
    c.batch_execute(DOWN_0004).await.unwrap();
    assert!(
        columna_reserva_existe(&c).await,
        "reservada_por/at deben volver tras el down de 0004"
    );
    // Up de 0004 otra vez: deja el esquema como lo espera el producto.
    c.batch_execute(UP_0004).await.unwrap();
    assert!(
        !columna_reserva_existe(&c).await,
        "reservada_por/at no deben existir tras reaplicar el up de 0004"
    );
}

#[tokio::test]
async fn deberia_rechazar_pos_x_fuera_de_rango() {
    let Some(c) = conectar().await else {
        eprintln!(
            "sin TEST_DATABASE_URL ni DATABASE_URL: salto deberia_rechazar_pos_x_fuera_de_rango"
        );
        return;
    };
    let _serie = SERIE.lock().await;
    asegurar_ups(&c).await;
    let tag = unico("px");
    let (rol, user, cat) = sembrar_base(&c, &tag).await;
    let err = c
        .query_one(
            "INSERT INTO postas (author_id, categoria_id, titulo, pos_x) VALUES ($1, $2, 'Título válido acá', 200000) RETURNING id",
            &[&user, &cat],
        )
        .await
        .expect_err("pos_x=200000 debe fallar el check");
    let msg = detalle(&err);
    assert!(
        msg.contains("postas_pos_x_check") || msg.contains("check"),
        "error esperado de check pos_x, fue: {msg}"
    );
    limpiar(&c, &user, &cat, &rol).await;
}

#[tokio::test]
async fn deberia_rechazar_titulo_de_dos_caracteres() {
    let Some(c) = conectar().await else {
        eprintln!(
            "sin TEST_DATABASE_URL ni DATABASE_URL: salto deberia_rechazar_titulo_de_dos_caracteres"
        );
        return;
    };
    let _serie = SERIE.lock().await;
    asegurar_ups(&c).await;
    let tag = unico("ti");
    let (rol, user, cat) = sembrar_base(&c, &tag).await;
    let err = c
        .query_one(
            "INSERT INTO postas (author_id, categoria_id, titulo) VALUES ($1, $2, 'ab') RETURNING id",
            &[&user, &cat],
        )
        .await
        .expect_err("título de 2 chars debe fallar el check");
    let msg = detalle(&err);
    assert!(
        msg.contains("postas_titulo_check") || msg.contains("check"),
        "error esperado de check titulo, fue: {msg}"
    );
    limpiar(&c, &user, &cat, &rol).await;
}

#[tokio::test]
async fn deberia_rechazar_email_sin_arroba() {
    let Some(c) = conectar().await else {
        eprintln!("sin TEST_DATABASE_URL ni DATABASE_URL: salto deberia_rechazar_email_sin_arroba");
        return;
    };
    let _serie = SERIE.lock().await;
    asegurar_ups(&c).await;
    let tag = unico("ma");
    let (rol, user, cat) = sembrar_base(&c, &tag).await;
    let email_malo = format!("{tag}-sin-arroba");
    let err = c
        .query_one(
            "INSERT INTO users (username, pass_hash, email, role_id) VALUES ($1, 'x', $2, $3) RETURNING id",
            &[&format!("{tag}u"), &email_malo, &rol],
        )
        .await
        .expect_err("email sin @ debe fallar el check");
    let msg = detalle(&err);
    assert!(
        msg.contains("users_email_check") || msg.contains("check"),
        "error esperado de check email, fue: {msg}"
    );
    limpiar(&c, &user, &cat, &rol).await;
}
