//! Service de registro: crea usuario y nombres en una transacción (todo o nada).
//! Recibe el contrato ya normalizado y validado. No emite sesión ni token:
//! el cliente obtiene el token con `POST /login`.

use crate::modules::auth::contracts::{Input, Output};
use crate::modules::auth::users::{NameColumns, Users};
use crate::utils::crypto::hash_password;
use crate::utils::db::{self, DbConn, RoleId};
use crate::utils::error::AppError;

/// Crea la cuenta (usuario + nombres) sin abrir sesión.
/// Falla con conflicto si username/email están tomados, o interno si falta el seed.
pub async fn execute(input: Input) -> Result<Output, AppError> {
    let pass_hash = hash_password(&input.password).await?;
    db::tx(async |c| {
        let role_id: RoleId = c.seed_id("roles", "user").await?;
        let sexo = input.sex.clone().unwrap_or_else(|| "otro".to_string());
        let sex_id: uuid::Uuid = db::seed(c, "sexes", &sexo).await?.get(0);

        let user_id = Users::create(
            c,
            &input.username,
            &pass_hash,
            &input.email,
            &role_id,
            input.phone.as_deref(),
            Some(sex_id),
        )
        .await?;

        Users::save_names(
            c,
            &user_id,
            &NameColumns::new(&input.first_name, &input.middle_names, &input.last_names),
        )
        .await?;

        let uid = user_id.into_uuid();
        tracing::info!(%uid, "usuario registrado");
        Ok(Output { user_id: uid })
    })
    .await
}
