//! Service de login: verifica credenciales y abre una sesión de 30 días.
//! Si la identidad no existe, verifica contra el hash dummy para igualar
//! tiempos y responde `Unauthorized` igual (no revela qué falló).

use crate::modules::auth::contracts::login::{Input, Output};
use crate::modules::auth::users::{Devices, Sessions, Users};
use crate::utils::crypto::{dummy_hash, generate_token, verify_password};
use crate::utils::db;
use crate::utils::error::AppError;

/// Abre una sesión para la identidad dada.
/// Falla con `Unauthorized` si la identidad no existe o la clave no coincide.
pub async fn execute(input: Input, user_agent: String) -> Result<Output, AppError> {
    // El email se guarda en minúsculas; si parece email, se busca así.
    let lookup = if input.identity.contains('@') {
        input.identity.trim().to_lowercase()
    } else {
        input.identity.trim().to_string()
    };
    let found = Users::find_by_identity(&lookup).await?;
    let (user_id, pass_hash, username) = match found {
        Some(v) => v,
        None => {
            // Sin cuenta: igualar tiempos contra el dummy y negar igual.
            let dummy = dummy_hash();
            let _ = verify_password(&input.password, &dummy).await;
            return Err(AppError::Unauthorized);
        }
    };
    verify_password(&input.password, &pass_hash).await?;

    let (token, token_hash) = generate_token();
    let uid = user_id.into_uuid();
    db::tx(async |c| {
        let ua = if user_agent.trim().is_empty() {
            "unknown"
        } else {
            user_agent.trim()
        };
        let device_id = Devices::find_or_create_web(c, &user_id, ua).await?;
        Sessions::open(c, &user_id, &device_id, &token_hash).await?;
        tracing::info!(%uid, "sesión abierta");
        Ok(Output { token, user_id: uid, username })
    })
    .await
}
