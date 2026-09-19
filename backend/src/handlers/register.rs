// TYPE: Functional
// ROLE: Handler "registrarse" — crea user + names + sesión.
// RESPONSIBILITY: Solo negocio en transacción. Cumple contracts/register.rs.
// MAIN OPERATION: Contract impl (call).

use crate::contracts::register::{Input, Output, Register};
use crate::crypto::{fingerprint, generate_token, hash_password};
use crate::db::Tx;
use crate::error::AppError;
use crate::http::Contract;
use crate::repositories::{fetch_device_type_id, fetch_nationality_id, fetch_role_id};

impl Contract for Register {
    type I = Input;
    type O = Output;

    async fn call(input: Input) -> Result<Output, AppError> {
        let pass_hash = hash_password(input.password.clone()).await?;
        let role_id = fetch_role_id("user").await?;
        let nationality_id = fetch_nationality_id(&input.nationality_iso2).await?;
        let device_type_id = fetch_device_type_id("web").await?;
        let (token, token_hash) = generate_token();

        let mut t = Tx::begin().await?;

        // Los unique de users llegan como Conflict desde From<sqlx::Error>.
        let user_id: uuid::Uuid = t
            .col("INSERT INTO users (username, pass_hash, email, role_id, nationality_id) VALUES ($1, $2, $3, $4, $5) RETURNING id")
            .bind(&input.username)
            .bind(&pass_hash)
            .bind(&input.email)
            .bind(role_id)
            .bind(nationality_id)
            .one()
            .await?;

        t.sql("INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'first', $2, 1)")
            .bind(user_id)
            .bind(&input.first_name)
            .exec()
            .await?;

        // Nombres filtrados primero: posiciones sin huecos y apellido obligatorio.
        // (validator no valida elementos de Vec; el CHECK es 1..100.)
        let middles: Vec<&String> = input
            .middle_names
            .iter()
            .filter(|s| !s.is_empty())
            .collect();
        let lasts: Vec<&String> = input
            .last_names
            .iter()
            .filter(|s| !s.is_empty())
            .collect();
        if lasts.is_empty() {
            return Err(AppError::Validation("se requiere al menos un apellido".into()));
        }
        for name in middles.iter().chain(lasts.iter()) {
            if name.chars().count() > 100 {
                return Err(AppError::Validation("los nombres no pueden superar 100 caracteres".into()));
            }
        }

        for (i, name) in middles.iter().enumerate() {
            t.sql("INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'additional', $2, $3)")
                .bind(user_id)
                .bind(*name)
                .bind((i + 1) as i16)
                .exec()
                .await?;
        }

        for (i, last_name) in lasts.iter().enumerate() {
            t.sql("INSERT INTO user_names (user_id, kind, name, position) VALUES ($1, 'last', $2, $3)")
                .bind(user_id)
                .bind(*last_name)
                .bind((i + 1) as i16)
                .exec()
                .await?;
        }

        let fingerprint = fingerprint(&format!("register-{user_id}"));
        let device_id: uuid::Uuid = t
            .col("INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, 'posta-register') RETURNING id")
            .bind(device_type_id)
            .bind(fingerprint)
            .one()
            .await?;

        t.sql("INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '30 days')")
            .bind(user_id)
            .bind(device_id)
            .bind(&token_hash)
            .exec()
            .await?;

        t.commit().await?;

        tracing::info!("usuario registrado: {} ({})", input.username, user_id);

        Ok(Output { token, user_id })
    }
}
