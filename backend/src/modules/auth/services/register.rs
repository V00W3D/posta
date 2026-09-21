// TYPE: Functional
// ROLE: Servicio Register — crea user, names, device y sesión.
// RESPONSIBILITY: Toda la lógica, con SQL a la vista.
// MAIN OPERATION: execute().

use uuid::Uuid;

use crate::crypto::{fingerprint, generate_token, hash_password};
use crate::db;
use crate::error::AppError;
use crate::modules::auth::contracts::register::{Input, Output};

pub async fn execute(input: Input) -> Result<Output, AppError> {
    let first = input.first_name.trim();
    let middle: Vec<&str> = input.middle_names.iter().map(|s| s.trim()).filter(|s| !s.is_empty()).collect();
    let last: Vec<&str> = input.last_names.iter().map(|s| s.trim()).filter(|s| !s.is_empty()).collect();
    if first.is_empty() || last.is_empty() {
        return Err(AppError::Validation("se requiere nombre y al menos un apellido".into()));
    }
    if middle.iter().chain(last.iter()).any(|n| n.chars().count() > 100) {
        return Err(AppError::Validation("cada nombre o apellido admite hasta 100 caracteres".into()));
    }
    let iso2 = input.nationality_iso2.trim().to_uppercase();
    let email = input.email.trim().to_lowercase();

    let pass_hash = hash_password(input.password.clone()).await?;
    let (token, token_hash) = generate_token();

    let mut client = db::pool().get().await?;
    let tx = client.transaction().await?;

    let role_id: Uuid = tx
        .query_opt("SELECT id FROM roles WHERE name = $1", &[&"user"])
        .await?
        .ok_or_else(|| AppError::internal("seed incompleto: falta el rol 'user'"))?
        .get(0);
    let nationality_id: Uuid = tx
        .query_opt("SELECT id FROM nationalities WHERE iso2 = $1", &[&iso2])
        .await?
        .ok_or_else(|| AppError::Validation("nacionalidad inválida".into()))?
        .get(0);
    let device_type_id: Uuid = tx
        .query_opt("SELECT id FROM device_types WHERE name = $1", &[&"web"])
        .await?
        .ok_or_else(|| AppError::internal("seed incompleto: falta el device_type 'web'"))?
        .get(0);

    let user_id: Uuid = tx
        .query_one(
            "INSERT INTO users (username, pass_hash, email, role_id, nationality_id) VALUES ($1, $2, $3, $4, $5) RETURNING id",
            &[&input.username, &pass_hash, &email, &role_id, &nationality_id],
        )
        .await?
        .get(0);

    let mut kinds: Vec<&str> = vec!["first"];
    let mut names: Vec<&str> = vec![first];
    let mut positions: Vec<i16> = vec![1];
    for (i, n) in middle.iter().enumerate() {
        kinds.push("additional");
        names.push(n);
        positions.push(i as i16 + 1);
    }
    for (i, n) in last.iter().enumerate() {
        kinds.push("last");
        names.push(n);
        positions.push(i as i16 + 1);
    }
    tx.execute(
        "INSERT INTO user_names (user_id, kind, name, position) SELECT $1::uuid, t.k, t.n, t.p FROM UNNEST($2::text[], $3::text[], $4::int2[]) AS t(k, n, p)",
        &[&user_id, &kinds, &names, &positions],
    )
    .await?;

    let fp = fingerprint(&format!("register-{user_id}"));
    let device_id: Uuid = tx
        .query_one(
            "INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, 'posta-register') RETURNING id",
            &[&device_type_id, &fp],
        )
        .await?
        .get(0);

    tx.execute(
        "INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '30 days')",
        &[&user_id, &device_id, &token_hash],
    )
    .await?;

    tx.commit().await?;
    tracing::info!(%user_id, "usuario registrado");
    Ok(Output { token, user_id })
}
