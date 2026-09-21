// TYPE: Functional
// ROLE: Servicio Register — crea user, names, device y sesión.
// RESPONSIBILITY: Toda la lógica, con SQL a la vista (te encanta verlo).
// MAIN OPERATION: execute().

use crate::db;
use crate::error::AppError;
use crate::modules::auth::contracts::register::{Input, Output};
use crate::crypto::{fingerprint, generate_token, hash_password};

pub async fn execute(input: Input) -> Result<Output, AppError> {
    // validación ya viene hecha por validator en el handler, pero por si acaso
    if input.last_names.iter().filter(|s| !s.is_empty()).count() == 0 {
        return Err(AppError::Validation("se requiere al menos un apellido".into()));
    }

    let pass_hash = "test_hash_dummy_for_debug".to_string();
    let (token, token_hash) = generate_token();

    // --- IDs de catálogos (queries simples, sin Tx aún, con db::query) ---
    let role_row = db::query_one("SELECT id FROM roles WHERE name=$1", &[&&"user" as &(dyn tokio_postgres::types::ToSql + Sync)]).await.map_err(|_| AppError::Internal("rol no encontrado".into()))?;
    let role_id: uuid::Uuid = role_row.get(0);

    let nat_row = db::query_one("SELECT id FROM nationalities WHERE iso2=$1", &[&input.nationality_iso2 as &(dyn tokio_postgres::types::ToSql + Sync)]).await.map_err(|_| AppError::Validation("nacionalidad inválida".into()))?;
    let nationality_id: uuid::Uuid = nat_row.get(0);

    let dev_row = db::query_one("SELECT id FROM device_types WHERE name=$1", &[&&"web" as &(dyn tokio_postgres::types::ToSql + Sync)]).await.map_err(|_| AppError::Internal("device_type no encontrado".into()))?;
    let device_type_id: uuid::Uuid = dev_row.get(0);

    // --- Transacción nativa ---
    let mut client = db::pool().get().await.map_err(|e| AppError::Internal(e.to_string()))?;
    let tx = client.transaction().await.map_err(|e| AppError::Internal(e.to_string()))?;

    tracing::error!("DEBUG register: username={} pass_hash={} len={}", input.username, &pass_hash[..20.min(pass_hash.len())], pass_hash.len());
    // Test simple query first
    let test_row = tx.query_one("SELECT $1::TEXT", &[&"test" as &(dyn tokio_postgres::types::ToSql + Sync)]).await.map_err(|e| { tracing::error!("test query failed: {}", e); AppError::Internal(e.to_string()) })?;
    tracing::error!("test query ok: {:?}", test_row.get::<_, String>(0));
    // Test with pass_hash as second param alone
    let test2 = tx.query_one("SELECT $1::TEXT, $2::TEXT", &[&&"user" as &(dyn tokio_postgres::types::ToSql + Sync), &&*pass_hash as &(dyn tokio_postgres::types::ToSql + Sync)]).await;
    tracing::error!("test2 result: {:?}", test2.map(|r| r.get::<_, String>(1)).map_err(|e| e.to_string()));
    // Test with simple pass_hash
    let test_pass: &str = "test";
    let params: &[&(dyn tokio_postgres::types::ToSql + Sync)] = &[&&*input.username as &(dyn tokio_postgres::types::ToSql + Sync), &test_pass as &(dyn tokio_postgres::types::ToSql + Sync), &&*input.email as &(dyn tokio_postgres::types::ToSql + Sync), &role_id as &(dyn tokio_postgres::types::ToSql + Sync), &nationality_id as &(dyn tokio_postgres::types::ToSql + Sync)];
    let user_id: uuid::Uuid = tx.query_one(
        "INSERT INTO users (username, pass_hash, email, role_id, nationality_id) VALUES ($1,$2,$3,$4,$5) RETURNING id",
        params,
    ).await.map_err(|e| {
        tracing::error!("register insert users failed: {} (debug: {:?}, pass_hash len {})", e, e, pass_hash.len());
        let msg = e.to_string();
        let msg = e.to_string();
        if msg.contains("users_username_key") { AppError::Conflict("El username ya existe".into()) }
        else if msg.contains("users_email_key") { AppError::Conflict("El email ya existe".into()) }
        else { AppError::Internal(msg) }
    })?.get(0);

    tx.execute(
        "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1,'first',$2,1)",
        &[&user_id as &(dyn tokio_postgres::types::ToSql + Sync), &input.first_name.as_str() as &(dyn tokio_postgres::types::ToSql + Sync)],
    ).await.map_err(|e| AppError::Internal(e.to_string()))?;

    for (i, name) in input.middle_names.iter().filter(|s| !s.is_empty()).enumerate() {
        tx.execute(
            "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1,'additional',$2,$3)",
            &[&user_id as &(dyn tokio_postgres::types::ToSql + Sync), &name.as_str() as &(dyn tokio_postgres::types::ToSql + Sync), &(i as i32 + 1) as &(dyn tokio_postgres::types::ToSql + Sync)],
        ).await.map_err(|e| AppError::Internal(e.to_string()))?;
    }
    for (i, last) in input.last_names.iter().filter(|s| !s.is_empty()).enumerate() {
        tx.execute(
            "INSERT INTO user_names (user_id, kind, name, position) VALUES ($1,'last',$2,$3)",
            &[&user_id as &(dyn tokio_postgres::types::ToSql + Sync), &last.as_str() as &(dyn tokio_postgres::types::ToSql + Sync), &(i as i32 + 1) as &(dyn tokio_postgres::types::ToSql + Sync)],
        ).await.map_err(|e| AppError::Internal(e.to_string()))?;
    }

    let fp = fingerprint(&format!("register-{user_id}"));
    let device_id: uuid::Uuid = tx.query_one(
        "INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1,$2,'posta-register') RETURNING id",
        &[&device_type_id as &(dyn tokio_postgres::types::ToSql + Sync), &fp.as_str() as &(dyn tokio_postgres::types::ToSql + Sync)],
    ).await.map_err(|e| AppError::Internal(e.to_string()))?.get(0);

    tx.execute(
        "INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1,$2,$3, now() + interval '30 days')",
        &[&user_id as &(dyn tokio_postgres::types::ToSql + Sync), &device_id as &(dyn tokio_postgres::types::ToSql + Sync), &token_hash.as_str() as &(dyn tokio_postgres::types::ToSql + Sync)],
    ).await.map_err(|e| AppError::Internal(e.to_string()))?;

    tx.commit().await.map_err(|e| AppError::Internal(e.to_string()))?;

    tracing::info!("usuario registrado: {} ({})", input.username, user_id);
    Ok(Output { token, user_id })
}
