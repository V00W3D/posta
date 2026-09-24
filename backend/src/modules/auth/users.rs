//! Puerta de persistencia de auth: cada escritura de `users`/`devices`/`sessions`
//! que pide el flujo de registro, con el SQL inline en cada call-site.
//!
//! El service pasa valores de dominio y recibe ids tipados;
//! ningún desempaquetado manual de filas sale de este módulo.

use crate::utils::db::{self, DeviceTypeId, RoleId};
use crate::utils::error::AppError;

// Los ids tipados viven en `db` (genérico único); se reexportan para
// conservar la ruta de importación que ya usa el service.
pub use crate::utils::db::{Device, DeviceId, User, UserId};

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
        c: &deadpool_postgres::Client,
        username: &str,
        pass_hash: &str,
        email: &str,
        role_id: &RoleId,
    ) -> Result<UserId, AppError> {
        db::one_en_as(
            c,
            r#"
            INSERT INTO users (username, pass_hash, email, role_id)
            VALUES ($1, $2, $3, $4)
            RETURNING id
            "#,
            &[&username, &pass_hash, &email, &role_id.as_uuid()],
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
}

/// Puerta de `devices`: inserta el dispositivo inicial del registro.
/// Decide nada de negocio, solo persiste; falla con `AppError`.
pub struct Devices;

impl Devices {
    /// Inserta el dispositivo inicial del registro y devuelve su id tipado.
    /// Falla si el tipo de dispositivo no existe.
    pub async fn create(
        c: &deadpool_postgres::Client,
        device_type_id: &DeviceTypeId,
        fingerprint_hash: &str,
    ) -> Result<DeviceId, AppError> {
        db::one_en_as(
            c,
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
            VALUES ($1, $2, 'posta-register')
            RETURNING id
            "#,
            &[&device_type_id.as_uuid(), &fingerprint_hash],
        )
        .await
    }
}

/// Puerta de `sessions`: abre la sesión inicial del registro.
/// Decide nada de negocio, solo persiste; falla con `AppError`.
pub struct Sessions;

impl Sessions {
    /// Abre una sesión de 30 días para ese usuario y dispositivo.
    /// Falla si el usuario o el dispositivo no existen.
    pub async fn open(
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
