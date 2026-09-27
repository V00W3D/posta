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
            .query_opt("SELECT id FROM devices WHERE fingerprint_hash = $1", &[&fp])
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
    /// Minutos de vigencia del access (15; las sesiones viejas de 30d expiran solas).
    pub const MINUTOS: i32 = 15;

    /// Abre una sesión de 15 minutos para ese usuario y dispositivo.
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
            VALUES ($1, $2, $3, NOW() + ($4::INTEGER * INTERVAL '1 minute'))
            "#,
            &[&user_id, &device_id, &token_hash, &Self::MINUTOS],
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

/// Fila vigente de `refresh_tokens` para decidir la rotación.
pub struct RefreshRow {
    /// Id del token presentado.
    pub id: uuid::Uuid,
    /// Dueño del token.
    pub user_id: uuid::Uuid,
    /// Familia de rotación (se revoca entera ante reuso).
    pub familia: uuid::Uuid,
    /// Si ya se usó (rotó), es reuso: posible robo.
    pub usado: bool,
}

/// Puerta de `refresh_tokens`: emite, rota y revoca por familia.
/// Decide nada de negocio, solo persiste; falla con `AppError`.
pub struct RefreshTokens;

impl RefreshTokens {
    /// Nombre de la cookie de refresh.
    pub const COOKIE: &str = "posta_rt";
    /// Días de vigencia del refresh (30).
    pub const DIAS: i32 = 30;
    /// Segundos de `Max-Age` (30d).
    pub const MAX_AGE: i64 = 30 * 24 * 60 * 60;

    /// Emite un refresh nuevo en la familia dada (o familia nueva si es `None`).
    pub async fn emitir(
        c: &Conn,
        user_id: &uuid::Uuid,
        familia: Option<uuid::Uuid>,
        token_hash: &str,
    ) -> Result<uuid::Uuid, AppError> {
        let fam = familia.unwrap_or_else(uuid::Uuid::new_v4);
        c.exec(
            "INSERT INTO refresh_tokens (user_id, token_hash, familia, expira_at) VALUES ($1, $2, $3, NOW() + ($4::INTEGER * INTERVAL '1 day'))",
            &[&user_id, &token_hash, &fam, &Self::DIAS],
        )
        .await?;
        Ok(fam)
    }

    /// Busca un refresh vigente por hash (no revocado, no vencido); `usado` indica reuso.
    pub async fn vigente_por_hash(hash: &str) -> Result<Option<RefreshRow>, AppError> {
        let row = crate::utils::db::query_opt(
            "SELECT id, user_id, familia, usado_at FROM refresh_tokens WHERE token_hash = $1 AND revocado_at IS NULL AND expira_at > now()",
            &[&hash],
        )
        .await?;
        row.map(|r| {
            let id: uuid::Uuid = r
                .try_get("id")
                .map_err(|e| AppError::internal(e.to_string()))?;
            let user_id: uuid::Uuid = r
                .try_get("user_id")
                .map_err(|e| AppError::internal(e.to_string()))?;
            let familia: uuid::Uuid = r
                .try_get("familia")
                .map_err(|e| AppError::internal(e.to_string()))?;
            let usado: Option<chrono::DateTime<chrono::Utc>> = r
                .try_get("usado_at")
                .map_err(|e| AppError::internal(e.to_string()))?;
            Ok(RefreshRow {
                id,
                user_id,
                familia,
                usado: usado.is_some(),
            })
        })
        .transpose()
    }

    /// Marca el token como usado (rotación) en la misma conexión del par nuevo.
    pub async fn marcar_usado(c: &Conn, id: &uuid::Uuid) -> Result<(), AppError> {
        c.exec(
            "UPDATE refresh_tokens SET usado_at = now() WHERE id = $1",
            &[&id],
        )
        .await
    }

    /// Revoca toda la familia (ante reuso: posible robo).
    pub async fn revocar_familia(familia: &uuid::Uuid) -> Result<(), AppError> {
        crate::utils::db::execute(
            "UPDATE refresh_tokens SET revocado_at = now() WHERE familia = $1 AND revocado_at IS NULL",
            &[&familia],
        )
        .await?;
        Ok(())
    }

    /// Revoca la familia de un hash dado (logout con cookie): resuelve la
    /// familia por hash sin exigir vigencia (vencida igual se limpia).
    pub async fn revocar_familia_por_hash(hash: &str) -> Result<(), AppError> {
        crate::utils::db::execute(
            "UPDATE refresh_tokens SET revocado_at = now() WHERE familia IN (SELECT familia FROM refresh_tokens WHERE token_hash = $1) AND revocado_at IS NULL",
            &[&hash],
        )
        .await?;
        Ok(())
    }

    /// Arma el `Set-Cookie` del refresh (HttpOnly, SameSite=Lax, Path=/).
    /// `Secure` solo si `COOKIE_SECURE=1` (en local http sin Secure o no viaja).
    pub fn set_cookie(valor: &str, secure: bool) -> String {
        let mut c = format!(
            "{}={valor}; HttpOnly; SameSite=Lax; Path=/; Max-Age={}",
            Self::COOKIE,
            Self::MAX_AGE
        );
        if secure {
            c.push_str("; Secure");
        }
        c
    }

    /// `Set-Cookie` vacía y expirada para limpiar el refresh (logout).
    pub fn clear_cookie() -> String {
        format!(
            "{}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
            Self::COOKIE
        )
    }

    /// Exige `Origin` dentro de la allowlist de CORS; otro origen es 403.
    /// Sin `Origin` (curl/navegación misma) pasa: el riesgo CSRF es del cross-site.
    pub fn exigir_origen(origin: Option<&str>, permitidos: &[String]) -> Result<(), AppError> {
        match origin {
            None => Ok(()),
            Some(o) if permitidos.iter().any(|p| p == o) => Ok(()),
            _ => Err(AppError::Forbidden),
        }
    }
}
