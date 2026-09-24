//! Puerta de persistencia de auth: cada escritura de `users`/`devices`/`sessions`
//! que pide el flujo de registro, con el SQL inline en cada call-site.
//!
//! El service pasa valores de dominio y recibe ids tipados;
//! ningún desempaquetado manual de filas sale de este módulo.

use crate::utils::crypto::hash_token;
use crate::utils::db::{Conn, DbConn, DeviceId, DeviceTypeId, Id, RoleId, UserId};
use crate::utils::error::AppError;

/// Columnas de nombres listas para el insert con `UNNEST` en `user_names`.
/// Los tres vectores siempre miden lo mismo: solo el constructor los arma.
pub struct NameColumns<'a> {
    kinds: Vec<&'a str>,
    names: Vec<&'a str>,
    positions: Vec<i16>,
}

impl<'a> NameColumns<'a> {
    /// Parte los nombres ya limpios en las columnas del `UNNEST`
    /// (`position` es `i16` porque la columna es `SMALLINT`).
    pub fn new(first: &'a str, middle: &'a [String], last: &'a [String]) -> Self {
        let mut kinds = vec!["first"];
        let mut names = vec![first];
        let mut positions: Vec<i16> = vec![1];
        for (kind, list) in [("additional", middle), ("last", last)] {
            for (i, n) in list.iter().enumerate() {
                kinds.push(kind);
                names.push(n);
                positions.push(i16::try_from(i + 1).expect("más nombres que un SMALLINT"));
            }
        }
        Self {
            kinds,
            names,
            positions,
        }
    }
}

/// Puerta de `users`: inserta la fila y sus nombres.
/// Decide nada de negocio, solo persiste;
/// falla con `AppError` (conflicto de únicos o seed faltante).
pub struct Users;

impl Users {
    /// Inserta una fila de `users` y devuelve su id tipado.
    /// Falla con conflicto si username/email ya existen.
    /// `phone` puede ser `None` (NULL) y `sex_id` `None` (sin sexo).
    pub async fn create(
        c: &Conn,
        username: &str,
        pass_hash: &str,
        email: &str,
        role_id: &RoleId,
        phone: Option<&str>,
        sex_id: Option<uuid::Uuid>,
    ) -> Result<UserId, AppError> {
        c.one_as(
            r#"
            INSERT INTO users (username, pass_hash, email, role_id, phone, sex_id)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id
            "#,
            &[&username, &pass_hash, &email, &role_id, &phone, &sex_id],
        )
        .await
    }

    /// Busca un usuario no borrado por username o email (el login acepta ambos).
    /// Devuelve su id, su hash y su nombre; `None` si no existe (el service iguala tiempos
    /// con el hash dummy antes de responder `Unauthorized`).
    pub async fn find_by_identity(
        identity: &str,
    ) -> Result<Option<(UserId, String, String)>, AppError> {
        let row = crate::utils::db::query_opt(
            r#"
            SELECT id, pass_hash, username FROM users
            WHERE (username = $1 OR email = $1) AND deleted = FALSE
            "#,
            &[&identity],
        )
        .await?;
        row.map(|r| {
            let id: uuid::Uuid = r
                .try_get("id")
                .map_err(|e| AppError::internal(e.to_string()))?;
            let pass_hash: String = r
                .try_get("pass_hash")
                .map_err(|e| AppError::internal(e.to_string()))?;
            let username: String = r
                .try_get("username")
                .map_err(|e| AppError::internal(e.to_string()))?;
            Ok((Id::new(id), pass_hash, username))
        })
        .transpose()
    }

    /// Busca un usuario no borrado por email exacto.
    pub async fn find_by_email(email: &str) -> Result<Option<UserId>, AppError> {
        let row = crate::utils::db::query_opt(
            "SELECT id FROM users WHERE email = $1 AND deleted = FALSE",
            &[&email],
        )
        .await?;
        row.map(|r| {
            r.try_get::<_, uuid::Uuid>("id")
                .map(Id::new)
                .map_err(|e| AppError::internal(e.to_string()))
        })
        .transpose()
    }

    /// Busca un usuario no borrado por teléfono exacto.
    pub async fn find_by_phone(phone: &str) -> Result<Option<UserId>, AppError> {
        let row = crate::utils::db::query_opt(
            "SELECT id FROM users WHERE phone = $1 AND deleted = FALSE",
            &[&phone],
        )
        .await?;
        row.map(|r| {
            r.try_get::<_, uuid::Uuid>("id")
                .map(Id::new)
                .map_err(|e| AppError::internal(e.to_string()))
        })
        .transpose()
    }

    /// Inserta todas las filas de nombres de un usuario en un solo `UNNEST`.
    /// Falla si los vectores no tienen el mismo largo o viola el constraint.
    pub async fn save_names(
        c: &Conn,
        user_id: &UserId,
        cols: &NameColumns<'_>,
    ) -> Result<(), AppError> {
        c.exec(
            r#"
            INSERT INTO user_names (user_id, kind, name, position)
            SELECT $1::UUID, t.k, t.n, t.p
            FROM UNNEST($2::TEXT[], $3::TEXT[], $4::INT2[]) AS t (k, n, p)
            "#,
            &[&user_id, &cols.kinds, &cols.names, &cols.positions],
        )
        .await
    }
}

/// Puerta de `devices`: inserta el dispositivo inicial del registro.
/// Decide nada de negocio, solo persiste; falla con `AppError`.
pub struct Devices;

impl Devices {
    /// Marca del agente que registra el dispositivo inicial (valor fijo de dominio, no input).
    pub const AGENT: &str = "posta-register";

    /// Arma la huella del dispositivo inicial de registro para un usuario.
    pub fn fingerprint(user_id: &UserId) -> String {
        hash_token(&format!("register-{}", user_id.into_uuid()))
    }

    /// Inserta el dispositivo inicial del registro y devuelve su id tipado.
    /// Falla si el tipo de dispositivo no existe.
    pub async fn create(
        c: &Conn,
        device_type_id: &DeviceTypeId,
        fingerprint_hash: &str,
    ) -> Result<DeviceId, AppError> {
        c.one_as(
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
            VALUES ($1, $2, $3)
            RETURNING id
            "#,
            &[&device_type_id, &fingerprint_hash, &Self::AGENT],
        )
        .await
    }

    /// Huella de un dispositivo web a partir del User-Agent visto (o "unknown").
    /// Incluye el usuario para no chocar entre cuentas detrás del mismo agente.
    pub fn fingerprint_for(user_id: &UserId, user_agent: &str) -> String {
        hash_token(&format!("web-{}-{user_agent}", user_id.into_uuid()))
    }

    /// Busca el dispositivo web por huella o lo crea; devuelve su id.
    /// Falla con interno si falta el seed `web`.
    pub async fn find_or_create_web(
        c: &Conn,
        user_id: &UserId,
        user_agent: &str,
    ) -> Result<DeviceId, AppError> {
        let fp = Self::fingerprint_for(user_id, user_agent);
        if let Some(row) = c
            .query_opt(
                "SELECT id FROM devices WHERE fingerprint_hash = $1",
                &[&fp],
            )
            .await?
        {
            let id: uuid::Uuid = row
                .try_get("id")
                .map_err(|e| AppError::internal(e.to_string()))?;
            c.exec(
                "UPDATE devices SET last_seen_at = now(), last_user_agent = $2 WHERE id = $1",
                &[&id, &user_agent],
            )
            .await?;
            return Ok(Id::new(id));
        }
        let device_type_id: DeviceTypeId = c.seed_id("device_types", "web").await?;
        c.one_as(
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
            VALUES ($1, $2, $3)
            RETURNING id
            "#,
            &[&device_type_id, &fp, &user_agent],
        )
        .await
    }
}

/// Puerta de `sessions`: abre la sesión inicial del registro.
/// Decide nada de negocio, solo persiste; falla con `AppError`.
pub struct Sessions;

impl Sessions {
    /// Duración de la sesión inicial en días (entero tipado, no input).
    pub const DAYS: i32 = 30;

    /// Abre una sesión de 30 días para ese usuario y dispositivo.
    /// Falla si el usuario o el dispositivo no existen.
    pub async fn open(
        c: &Conn,
        user_id: &UserId,
        device_id: &DeviceId,
        token_hash: &str,
    ) -> Result<(), AppError> {
        c.exec(
            r#"
            INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
            VALUES ($1, $2, $3, NOW() + ($4::INTEGER * INTERVAL '1 day'))
            "#,
            &[&user_id, &device_id, &token_hash, &Self::DAYS],
        )
        .await
    }

    /// Revoca una sesión por id (logout): marca `revoked_at = now()`.
    /// Es idempotente: revocar dos veces sigue siendo éxito.
    pub async fn revoke(session_id: &uuid::Uuid) -> Result<(), AppError> {
        crate::utils::db::execute(
            "UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL",
            &[&session_id],
        )
        .await?;
        Ok(())
    }
}
