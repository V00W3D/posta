//! Service de registro: crea usuario, nombres, dispositivo y sesión en una
//! transacción (todo o nada). Recibe el contrato ya normalizado y validado.

use crate::modules::auth::contracts::{Input, Output};
use crate::modules::auth::users::{Devices, NameColumns, Sessions, Users};
use crate::utils::crypto::{generate_token, hash_password};
use crate::utils::db::{self, DbConn, DeviceTypeId, RoleId};
use crate::utils::error::AppError;

/// Crea la cuenta y emite su sesión inicial (30 días).
/// Falla con conflicto si username/email están tomados, o interno si falta el seed.
pub async fn execute(input: Input) -> Result<Output, AppError> {
    let pass_hash = hash_password(&input.password).await?;
    let (token, token_hash) = generate_token();
    db::tx(async |c| {
        let role_id: RoleId = c.seed_id("roles", "user").await?;
        let device_type_id: DeviceTypeId = c.seed_id("device_types", "web").await?;

        let user_id = Users::create(c, &input.username, &pass_hash, &input.email, &role_id).await?;

        Users::save_names(
            c,
            &user_id,
            &NameColumns::new(&input.first_name, &input.middle_names, &input.last_names),
        )
        .await?;

        let device_id = Devices::create(c, &device_type_id, &Devices::fingerprint(&user_id)).await?;

        Sessions::open(c, &user_id, &device_id, &token_hash).await?;

        let uid = user_id.into_uuid();
        tracing::info!(%uid, "usuario registrado");
        Ok(Output {
            token,
            user_id: uid,
        })
    })
    .await
}
