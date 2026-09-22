// TYPE: Functional
// ROLE: Endpoint Register — contrato, service y ruta en un solo archivo.
// RESPONSIBILITY: I/O con validator, lógica con SQL a la vista, y su Entry
//                  para el registro único. Se lee de arriba a abajo.
// MAIN OPERATION: execute(), route().

use serde::{Deserialize, Serialize};
use uuid::Uuid;
use validator::Validate;

use crate::utils::deal;

use crate::utils::handler;
use crate::utils::logfmt::Access;
use crate::utils::req;
use crate::utils::routes::{Entry, post};
use crate::utils::{
    crypto::{fingerprint, generate_token, hash_password},
    db,
    error::AppError,
};

// --- Contrato: lo que entra y lo que sale ---

#[derive(Deserialize, Serialize, Validate, Debug)]
pub struct Input {
    #[serde(deserialize_with = "deal::trim")]
    #[validate(length(min = 3, max = 30, message = "el usuario mide 3 a 30 caracteres"))]
    pub username: String,
    #[serde(deserialize_with = "deal::lower")]
    #[validate(email(message = "dirección inválida"))]
    pub email: String,
    #[validate(length(min = 8, message = "la clave mide 8 como mínimo"))]
    pub password: String,
    #[serde(deserialize_with = "deal::trim")]
    #[validate(length(min = 1, max = 100, message = "el nombre mide 1 a 100 caracteres"))]
    pub first_name: String,
    #[serde(default, deserialize_with = "deal::clean_list")]
    pub middle_names: Vec<String>,
    #[serde(deserialize_with = "deal::clean_list")]
    #[validate(length(min = 1, message = "se requiere al menos un apellido"))]
    pub last_names: Vec<String>,
    #[serde(deserialize_with = "deal::upper")]
    #[validate(length(equal = 2, message = "nacionalidad de 2 letras"))]
    pub nationality_iso2: String,
}

#[derive(Serialize, Debug)]
pub struct Output {
    pub token: String,
    pub user_id: Uuid,
}

// --- Service: toda la lógica, con SQL a la vista ---

pub async fn execute(input: Input) -> Result<Output, AppError> {
    // Input llega normalizado y validado (deal + validator): directo al negocio.
    let pass_hash = hash_password(&input.password).await?;
    let (token, token_hash) = generate_token();

    // Una sola conexión para todo: BEGIN/COMMIT solo valen sobre la misma.
    let c = db::conn().await?;
    c.execute("BEGIN", &[]).await?;
    let out: Result<Output, AppError> = async {
        let role_row = c
            .query_opt("SELECT id FROM roles WHERE name = $1", &[&"user"])
            .await?;
        let role_id: Uuid = role_row
            .ok_or_else(|| AppError::internal("seed incompleto: falta el rol 'user'"))?
            .get(0);
        let nat_row = c
            .query_opt(
                "SELECT id FROM nationalities WHERE iso2 = $1",
                &[&input.nationality_iso2],
            )
            .await?;
        let nationality_id: Uuid = nat_row
            .ok_or_else(|| AppError::Validation("nacionalidad inválida".into()))?
            .get(0);
        let dev_row = c
            .query_opt("SELECT id FROM device_types WHERE name = $1", &[&"web"])
            .await?;
        let device_type_id: Uuid = dev_row
            .ok_or_else(|| AppError::internal("seed incompleto: falta el device_type 'web'"))?
            .get(0);

        let user_id: Uuid = c
            .query_one(
                r#"INSERT INTO users (username, pass_hash, email, role_id, nationality_id)
           VALUES ($1, $2, $3, $4, $5) RETURNING id"#,
                &[
                    &input.username,
                    &pass_hash,
                    &input.email,
                    &role_id,
                    &nationality_id,
                ],
            )
            .await?
            .get(0);

        let mut kinds: Vec<&str> = vec!["first"];
        let mut names: Vec<&str> = vec![&input.first_name];
        let mut positions: Vec<i16> = vec![1];
        for (kind, list) in [
            ("additional", input.middle_names.as_slice()),
            ("last", input.last_names.as_slice()),
        ] {
            for (i, n) in list.iter().enumerate() {
                kinds.push(kind);
                names.push(n);
                positions.push(i as i16 + 1);
            }
        }
        c.execute(
            r#"INSERT INTO user_names (user_id, kind, name, position)
           SELECT $1::uuid, t.k, t.n, t.p
           FROM UNNEST($2::text[], $3::text[], $4::int2[]) AS t(k, n, p)"#,
            &[&user_id, &kinds, &names, &positions],
        )
        .await?;

        let fp = fingerprint(&format!("register-{user_id}"));
        let device_id: Uuid = c
            .query_one(
                r#"INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
           VALUES ($1, $2, 'posta-register') RETURNING id"#,
                &[&device_type_id, &fp],
            )
            .await?
            .get(0);

        c.execute(
            r#"INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
           VALUES ($1, $2, $3, now() + interval '30 days')"#,
            &[&user_id, &device_id, &token_hash],
        )
        .await?;

        c.execute("COMMIT", &[]).await?;
        tracing::info!(%user_id, "usuario registrado");
        Ok(Output { token, user_id })
    }
    .await;
    if out.is_err() {
        let _ = c.execute("ROLLBACK", &[]).await;
    }
    out
}

// --- Ruta: 1 línea funcional (valida, ejecuta, 201) ---

pub fn route() -> Entry {
    post(
        "/register",
        Access::Public,
        "Registro de usuario",
        |b: req::Body<Input>| handler::created(b, execute),
    )
}
