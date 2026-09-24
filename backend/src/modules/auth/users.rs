//! Puerta de persistencia de auth: cada escritura de `users`/`devices`/`sessions`
//! que pide el flujo de registro, con el SQL inline en cada call-site.
//!
//! El service pasa valores de dominio y recibe ids tipados;
//! ningún desempaquetado manual de filas sale de este módulo.

use uuid::Uuid;

use crate::utils::{db::FromRow, error::AppError};

/// Id tipado de una fila de `users`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct UserId(pub Uuid);

/// Id tipado de una fila de `devices`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct DeviceId(pub Uuid);

impl From<Uuid> for UserId {
    fn from(id: Uuid) -> Self {
        Self(id)
    }
}

impl From<Uuid> for DeviceId {
    fn from(id: Uuid) -> Self {
        Self(id)
    }
}

impl UserId {
    /// Expone el `Uuid` interno para bindear parámetros.
    pub fn as_uuid(&self) -> &Uuid {
        &self.0
    }
}

impl DeviceId {
    /// Expone el `Uuid` interno para bindear parámetros.
    pub fn as_uuid(&self) -> &Uuid {
        &self.0
    }
}

impl FromRow for UserId {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        row.try_get("id").map(Self).map_err(|e| AppError::internal(e.to_string()))
    }
}

impl FromRow for DeviceId {
    fn from_row(row: &tokio_postgres::Row) -> Result<Self, AppError> {
        row.try_get("id").map(Self).map_err(|e| AppError::internal(e.to_string()))
    }
}

/// Columnas de nombres listas para el insert con `UNNEST` en `user_names`.
/// Representa los tres vectores paralelos que pide el `UNNEST`; decide el orden
/// de inserción; falla en el service si los largos no coinciden.
pub struct NameColumns<'a> {
    /// Clases de nombre (`first`, `additional`, `last`).
    pub kinds: Vec<&'a str>,
    /// Valores en orden.
    pub names: Vec<&'a str>,
    /// Posición base uno dentro de cada clase (columna `SMALLINT`).
    pub positions: Vec<i16>,
}

/// Puerta de base del dominio de auth.
/// Centraliza el SQL de registro; decide nada de negocio, solo persiste;
/// falla con `AppError` (conflicto de únicos o seed faltante).
pub struct Users;

impl Users {
    /// Lee el `id` de una fila de catálogo semilla por nombre.
    /// Decide el texto del error según la tabla; falla con Internal si la tabla
    /// no está en la lista blanca o si falta la fila semilla.
    pub async fn seed_id(
        c: &deadpool_postgres::Client,
        table: &str,
        name: &str,
    ) -> Result<Uuid, AppError> {
        // El nombre de tabla se interpola, así que pasa por lista blanca primero.
        let what = match table {
            "roles" => format!("role '{name}'"),
            "device_types" => format!("device_type '{name}'"),
            _ => return Err(AppError::internal(format!("incomplete seed: unknown table '{table}'"))),
        };
        let sql = format!("SELECT id FROM {table} WHERE name = $1");
        let row = crate::utils::db::req(
            c.query_opt(&sql, &[&name]).await?,
            || AppError::internal(format!("incomplete seed: missing {what}")),
        )?;
        row.try_get("id").map_err(|e| AppError::internal(e.to_string()))
    }

    /// Inserta una fila de `users` y devuelve su id tipado.
    /// Falla con conflicto si username/email ya existen.
    pub async fn create(
        c: &deadpool_postgres::Client,
        username: &str,
        pass_hash: &str,
        email: &str,
        role_id: &Uuid,
    ) -> Result<UserId, AppError> {
        crate::utils::db::one_en_as(
            c,
            r#"
            INSERT INTO users (username, pass_hash, email, role_id)
            VALUES ($1, $2, $3, $4)
            RETURNING id
            "#,
            &[&username, &pass_hash, &email, &role_id],
        )
        .await
    }

    /// Inserta todas las filas de nombres de un usuario en un solo `UNNEST`.
    /// Falla si los vectores no tienen el mismo largo o viola el constraint.
    pub async fn save_names(
        c: &deadpool_postgres::Client,
        user_id: &UserId,
        cols: &NameColumns<'_>,
    ) -> Result<(), AppError> {
        c.execute(
            r#"
            INSERT INTO user_names (user_id, kind, name, position)
            SELECT $1::UUID, t.k, t.n, t.p
            FROM UNNEST($2::TEXT[], $3::TEXT[], $4::INT2[]) AS t (k, n, p)
            "#,
            &[user_id.as_uuid(), &cols.kinds, &cols.names, &cols.positions],
        )
        .await?;
        Ok(())
    }

    /// Inserta el dispositivo inicial del registro y devuelve su id tipado.
    /// Falla si el tipo de dispositivo no existe.
    pub async fn create_device(
        c: &deadpool_postgres::Client,
        device_type_id: &Uuid,
        fingerprint_hash: &str,
    ) -> Result<DeviceId, AppError> {
        crate::utils::db::one_en_as(
            c,
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
            VALUES ($1, $2, 'posta-register')
            RETURNING id
            "#,
            &[&device_type_id, &fingerprint_hash],
        )
        .await
    }

    /// Abre una sesión de 30 días para ese usuario y dispositivo.
    /// Falla si el usuario o el dispositivo no existen.
    pub async fn create_session(
        c: &deadpool_postgres::Client,
        user_id: &UserId,
        device_id: &DeviceId,
        token_hash: &str,
    ) -> Result<(), AppError> {
        c.execute(
            r#"
            INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
            VALUES ($1, $2, $3, NOW() + INTERVAL '30 days')
            "#,
            &[user_id.as_uuid(), device_id.as_uuid(), &token_hash],
        )
        .await?;
        Ok(())
    }
}
