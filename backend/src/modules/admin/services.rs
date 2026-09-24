//! Services de administración: lista paginada, cambio de rol y baja
//! lógica de usuarios. Todo es `Access::Admin`; el extractor ya filtró.

use uuid::Uuid;

use crate::modules::admin::contracts::UserRow;
use crate::utils::db::{self, FromRow};
use crate::utils::error::AppError;

const COLUMNAS: &str = "u.id, u.username, u.email, r.name AS role, u.created_at";

/// Lista usuarios no borrados con su rol, paginado simple.
pub async fn listar(limit: i64, offset: i64) -> Result<Vec<UserRow>, AppError> {
    let sql = format!("SELECT {COLUMNAS} FROM users u JOIN roles r ON r.id = u.role_id WHERE u.deleted = FALSE ORDER BY u.created_at DESC LIMIT $1 OFFSET $2");
    let filas = db::query(&sql, &[&limit, &offset]).await?;
    filas.iter().map(UserRow::from_row).collect()
}

/// Cambia el rol de un usuario no borrado. Falla con 400 si el rol no es
/// `admin` ni `user`; con 404 si no existe o está borrado.
pub async fn cambiar_rol(id: Uuid, role: &str) -> Result<UserRow, AppError> {
    if role != "admin" && role != "user" {
        return Err(AppError::Validation("role vale admin o user".to_string()));
    }
    let tocadas = db::execute(
        "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = $2) WHERE id = $1 AND deleted = FALSE",
        &[&id, &role],
    )
    .await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(%id, "rol cambiado a {role}");
    let fila = db::req(
        db::query_opt(
            &format!("SELECT {COLUMNAS} FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1"),
            &[&id],
        )
        .await?,
        || AppError::NotFound,
    )?;
    UserRow::from_row(&fila)
}

/// Da de baja lógica un usuario. Falla con 404 si no existe o ya está borrado.
pub async fn borrar(id: Uuid) -> Result<(), AppError> {
    let tocadas = db::execute(
        "UPDATE users SET deleted_at = now() WHERE id = $1 AND deleted = FALSE",
        &[&id],
    )
    .await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(%id, "usuario dado de baja");
    Ok(())
}
