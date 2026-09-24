//! Puerta de persistencia de auth: cada escritura de `users`/`devices`/`sessions`
//! que pide el flujo de registro, con el SQL inline en cada call-site.
//!
//! El service pasa valores de dominio y recibe ids tipados;
//! ningún desempaquetado manual de filas sale de este módulo.

use crate::utils::db::{Conn, DbConn, DeviceTypeId, RoleId, UserId};
use crate::utils::error::AppError;

/// Columnas de nombres listas para el insert con `UNNEST` en `user_names`.
/// Representa los tres vectores paralelos que pide el `UNNEST`; decide el orden
/// de inserción; falla en el service si los largos no coinciden.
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
        Self { kinds, names, positions }
    }
}

/// Puerta de `users`: inserta la fila y sus nombres.
/// Decide nada de negocio, solo persiste;
/// falla con `AppError` (conflicto de únicos o seed faltante).
pub struct Users;

impl Users {
    /// Inserta una fila de `users` y devuelve su id tipado.
    /// Falla con conflicto si username/email ya existen.
    pub async fn create(
        c: &Conn,
        username: &str,
        pass_hash: &str,
        email: &str,
        role_id: &RoleId,
    ) -> Result<UserId, AppError> {
        c.una_como(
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

    /// Inserta el dispositivo inicial del registro y devuelve su id tipado.
    /// Falla si el tipo de dispositivo no existe.
    pub async fn create(
        c: &Conn,
        device_type_id: &DeviceTypeId,
        fingerprint_hash: &str,
    ) -> Result<crate::utils::db::DeviceId, AppError> {
        // El agente es valor fijo de dominio (const, no input), por eso se
        // interpola como literal en vez de parámetro.
        let sql = format!(
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
            VALUES ($1, $2, '{}')
            RETURNING id
            "#,
            Self::AGENT
        );
        c.una_como(&sql, &[&device_type_id, &fingerprint_hash]).await
    }
}

/// Puerta de `sessions`: abre la sesión inicial del registro.
/// Decide nada de negocio, solo persiste; falla con `AppError`.
pub struct Sessions;

impl Sessions {
    /// Duración de la sesión inicial en días (entero tipado, no input).
    pub const DAYS: i64 = 30;

    /// Abre una sesión de 30 días para ese usuario y dispositivo.
    /// Falla si el usuario o el dispositivo no existen.
    pub async fn open(
        c: &Conn,
        user_id: &UserId,
        device_id: &crate::utils::db::DeviceId,
        token_hash: &str,
    ) -> Result<(), AppError> {
        // El intervalo se interpola con el entero tipado de `DAYS` (no es input
        // del cliente), porque el driver no acepta parámetros en el `INTERVAL`.
        let sql = format!(
            r#"
            INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
            VALUES ($1, $2, $3, NOW() + INTERVAL '{} days')
            "#,
            Self::DAYS
        );
        c.exec(&sql, &[&user_id, &device_id, &token_hash]).await
    }
}
