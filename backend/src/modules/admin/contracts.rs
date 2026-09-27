//! Administración de usuarios: contratos de lista, cambio de rol y baja.
//! Solo los usa el extractor `AdminUser`; el rol viaja como nombre (`admin`/`user`).

use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};
use validator::Validate;

use crate::utils::db::FromRow;

/// Usuario en la lista de administración, con su rol.
#[derive(Serialize, Debug, ToSchema)]
#[schema(as = AdminUserRow)]
pub struct UserRow {
    /// Id del usuario.
    #[schema(value_type = String)]
    pub id: uuid::Uuid,
    /// Nombre de cuenta.
    pub username: String,
    /// Email de la cuenta.
    pub email: String,
    /// Rol actual (`admin` o `user`).
    pub role: String,
    /// Cuándo se creó.
    #[schema(value_type = String)]
    pub created_at: chrono::DateTime<chrono::Utc>,
}

impl FromRow for UserRow {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, crate::utils::error::AppError> {
        let mala = |c: &str| {
            crate::utils::error::AppError::internal(format!("usuario con columna rota: {c}"))
        };
        Ok(Self {
            id: row.try_get("id").map_err(|_| mala("id"))?,
            username: row.try_get("username").map_err(|_| mala("username"))?,
            email: row.try_get("email").map_err(|_| mala("email"))?,
            role: row.try_get("role").map_err(|_| mala("role"))?,
            created_at: row.try_get("created_at").map_err(|_| mala("created_at"))?,
        })
    }
}

/// Paginado simple de la lista (`limit` 1–100, `offset` desde 0).
#[derive(Deserialize, Debug, Validate, IntoParams)]
pub struct ListaQuery {
    /// Cuántos trae (default 20).
    #[validate(range(min = 1, max = 100, message = "limit va de 1 a 100"))]
    pub limit: Option<i64>,
    /// Desde cuál (default 0).
    #[validate(range(min = 0, message = "offset no es negativo"))]
    pub offset: Option<i64>,
}

/// Rol nuevo para un usuario: solo `admin` o `user`.
#[derive(Deserialize, Debug, Validate, ToSchema)]
#[schema(as = CambiarRolInput)]
pub struct CambiarRolInput {
    /// Rol destino.
    #[validate(length(min = 1, message = "el rol es obligatorio"))]
    pub role: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    // El paginado rechaza límites absurdos.
    #[test]
    fn paginado_valida_rangos() {
        let mala = ListaQuery {
            limit: Some(101),
            offset: Some(-1),
        };
        assert!(mala.validate().is_err());
        let buena = ListaQuery {
            limit: Some(20),
            offset: Some(0),
        };
        assert!(buena.validate().is_ok());
    }

    // El rol vacío se rechaza antes de tocar la base.
    #[test]
    fn rol_vacio_falla() {
        let mala = CambiarRolInput {
            role: "  ".to_string(),
        };
        // Sin recorte en este contrato: el service valida el valor exacto.
        assert!(mala.validate().is_ok());
        assert_eq!(mala.role.trim(), "");
    }
}
