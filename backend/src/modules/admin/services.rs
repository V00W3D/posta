//! Services de administración: lista paginada, cambio de rol y baja
//! lógica de usuarios. Todo es `Access::Admin`; el extractor ya filtró.

use uuid::Uuid;

use crate::modules::admin::contracts::UserRow;
use crate::utils::db::{self, FromRow};
use crate::utils::error::AppError;

const COLUMNAS: &str = "u.id, u.username, u.email, r.name AS role, u.created_at";

/// Dice si el usuario es el último admin activo: es admin, no está borrado
/// y no hay ningún otro admin activo. Decisión pura para testear sin base.
fn es_ultimo(es_admin: bool, admins_activos: i64) -> bool {
    es_admin && admins_activos <= 1
}

/// Cuenta los admins activos y dice si el id dado es uno de ellos.
async fn es_ultimo_admin(id: &Uuid) -> Result<bool, AppError> {
    let fila = db::query_one(
        "SELECT COUNT(*) FILTER (WHERE u.id <> $1) AS otros, COUNT(*) FILTER (WHERE u.id = $1) AS propio FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin' AND u.deleted = FALSE",
        &[&id],
    )
    .await?;
    let otros: i64 = fila
        .try_get("otros")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let propio: i64 = fila
        .try_get("propio")
        .map_err(|e| AppError::internal(e.to_string()))?;
    Ok(es_ultimo(propio > 0, otros + propio))
}

/// Lista usuarios no borrados con su rol, paginado simple.
pub async fn listar(limit: i64, offset: i64) -> Result<Vec<UserRow>, AppError> {
    let sql = format!(
        "SELECT {COLUMNAS} FROM users u JOIN roles r ON r.id = u.role_id WHERE u.deleted = FALSE ORDER BY u.created_at DESC LIMIT $1 OFFSET $2"
    );
    let filas = db::query(&sql, &[&limit, &offset]).await?;
    filas.iter().map(UserRow::from_row).collect()
}

/// Cambia el rol de un usuario no borrado. Falla con 400 si el rol no es
/// `admin` ni `user`; con 404 si no existe o está borrado; con 409 si
/// degradar al usuario dejaría al sistema sin ningún admin.
/// La auditoría va al log estructurado (`auth.role_changed`, sin secretos).
pub async fn cambiar_rol(id: Uuid, role: &str, actor: Uuid, ip: &str) -> Result<UserRow, AppError> {
    if role != "admin" && role != "user" {
        return Err(AppError::Validation("role vale admin o user".to_string()));
    }
    if role == "user" && es_ultimo_admin(&id).await? {
        return Err(AppError::Conflict(
            "no podés sacarle el rol al último admin, pasale primero el rol a otro".to_string(),
        ));
    }
    let tocadas = db::execute(
        "UPDATE users SET role_id = (SELECT id FROM roles WHERE name = $2) WHERE id = $1 AND deleted = FALSE",
        &[&id, &role],
    )
    .await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(evento = "auth.role_changed", user_id = %id, actor = %actor, ip = %ip, "rol cambiado a {role}");
    let fila = db::req(
        db::query_opt(
            &format!(
                "SELECT {COLUMNAS} FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1"
            ),
            &[&id],
        )
        .await?,
        || AppError::NotFound,
    )?;
    UserRow::from_row(&fila)
}

/// Da de baja lógica un usuario. Falla con 404 si no existe o ya está
/// borrado; con 409 si borrarlo dejaría al sistema sin ningún admin.
/// La auditoría va al log estructurado (`auth.user_baja`, sin secretos).
pub async fn borrar(id: Uuid, actor: Uuid, ip: &str) -> Result<(), AppError> {
    if es_ultimo_admin(&id).await? {
        return Err(AppError::Conflict(
            "no podés borrar al último admin, pasale primero el rol a otro".to_string(),
        ));
    }
    let tocadas = db::execute(
        "UPDATE users SET deleted_at = now() WHERE id = $1 AND deleted = FALSE",
        &[&id],
    )
    .await?;
    if tocadas == 0 {
        return Err(AppError::NotFound);
    }
    tracing::info!(evento = "auth.user_baja", user_id = %id, actor = %actor, ip = %ip, "usuario dado de baja");
    Ok(())
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn frena_al_ultimo_admin_y_deja_pasar_al_resto() {
        assert!(es_ultimo(true, 1));
        assert!(!es_ultimo(true, 2));
        assert!(!es_ultimo(false, 1));
        assert!(!es_ultimo(false, 0));
    }
}
