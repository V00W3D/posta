//! Auth persistence gateway: every `users`/`devices`/`sessions` write
//! the registration flow needs, with SQL inline at each call site.
//!
//! The service layer passes domain values in and gets typed ids back;
//! no manual row unpacking leaks outside this module.

use uuid::Uuid;

use crate::utils::{db::FromRow, error::AppError};

/// Strongly typed id of a `users` row.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct UserId(pub Uuid);

/// Strongly typed id of a `devices` row.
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
    /// Exposes the inner `Uuid` for parameter binding.
    pub fn as_uuid(&self) -> &Uuid {
        &self.0
    }
}

impl DeviceId {
    /// Exposes the inner `Uuid` for parameter binding.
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

/// Name columns ready for the `UNNEST` insert into `user_names`.
pub struct NameColumns<'a> {
    /// Name kinds (`first`, `additional`, `last`).
    pub kinds: Vec<&'a str>,
    /// Name values in order.
    pub names: Vec<&'a str>,
    /// One-based position inside each kind (`SMALLINT` column).
    pub positions: Vec<i16>,
}

/// Database gateway for the auth domain.
pub struct Users;

impl Users {
    /// Reads the `id` of a seed catalog row by name.
    pub async fn seed_id(
        c: &deadpool_postgres::Client,
        table: &str,
        name: &str,
    ) -> Result<Uuid, AppError> {
        // Table name is interpolated, so it goes through an allow-list first.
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

    /// Inserts a `users` row and returns its typed id.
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

    /// Inserts every name row for a user in a single `UNNEST` statement.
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

    /// Inserts the initial registration device and returns its typed id.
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

    /// Opens a 30-day session for the given user and device.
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
