use serde::{Deserialize, Serialize};
use uuid::Uuid;
use validator::Validate;

use utoipa::ToSchema;

use crate::utils::normalize;
use crate::utils::{crypto::{generate_token, hash_password, hash_token}, db, error::AppError};
use crate::utils::routes::{Access, DocResponse};
use crate::utils::routes::{Entry, created};

// La validación vive en los atributos de cada campo; el service no valida.
/// Datos para crear una cuenta. Todo es obligatorio salvo `middle_names`.
#[derive(Deserialize, Serialize, Validate, Debug, ToSchema)]
#[schema(as = RegisterInput)]
pub struct Input {
    /// Nombre de usuario único, de 3 a 30 caracteres.
    #[serde(deserialize_with = "normalize::trim")]
    #[validate(length(min = 3, max = 30, message = "el usuario mide 3 a 30 caracteres"))]
    pub username: String,
    /// Correo único; se guarda en minúsculas.
    #[serde(deserialize_with = "normalize::lower")]
    #[validate(email(message = "dirección inválida"))]
    pub email: String,
    /// Clave de 8 caracteres como mínimo; se guarda con hash, nunca en claro.
    #[validate(length(min = 8, message = "la clave mide 8 como mínimo"))]
    pub password: String,
    /// Nombre de pila, de 1 a 100 caracteres.
    #[serde(deserialize_with = "normalize::trim")]
    #[validate(length(min = 1, max = 100, message = "el nombre mide 1 a 100 caracteres"))]
    pub first_name: String,
    /// Segundos nombres en orden. Puede venir vacío.
    #[serde(default, deserialize_with = "normalize::clean_list")]
    pub middle_names: Vec<String>,
    /// Apellidos en orden, al menos uno.
    #[serde(deserialize_with = "normalize::clean_list")]
    #[validate(length(min = 1, message = "se requiere al menos un apellido"))]
    pub last_names: Vec<String>,
}

#[derive(Serialize, Debug, ToSchema)]
#[schema(as = RegisterOutput)]
/// Cuenta creada y sesión inicial emitida (30 días).
pub struct Output {
    /// Token portador de la sesión. Se exhibe una sola vez: en la base solo persiste su hash.
    pub token: String,
    /// Id del usuario creado, en formato uuid.
    #[schema(value_type = String)]
    pub user_id: Uuid,
}

/// ===========================================================================
/// Service: crear la cuenta completa o no crear nada.
/// ---------------------------------------------------------------------------
/// Todo pasa por UNA conexión pedida una sola vez: el BEGIN de abajo y el
/// COMMIT del final sí abrazan cada INSERT del medio. Si algo falla en el
/// camino se vuelve con ROLLBACK y la base queda como si nadie hubiera
/// llamado: o la cuenta existe entera, o no existe.
///
/// El orden cuenta una historia: primero se resuelven los catálogos (rol y
/// tipo de dispositivo), después nace el usuario, después sus nombres, después su dispositivo y al final su sesión. Cada INSERT usa lo
/// que devolvió el anterior, por eso van en secuencia y no en paralelo.
///
/// Sobre los tokens: acá nace una sola sesión de 30 días, simple a propósito.
/// El par access (1 hora) + refresh (1 mes) con regeneración y logout forzado
/// es trabajo del login, no de este archivo.
/// ===========================================================================
/// Crea la cuenta completa (usuario, nombres, dispositivo y sesión) o no crea nada.
///
/// # Errors
///
/// `AppError::Conflict` si el username o email ya están tomados;
/// `AppError::Validation` si los campos no pasan validación;
/// `AppError::Internal` si falta el seed (`roles`, `device_types`) o falla
/// la base a mitad de camino (con ROLLBACK, sin filas huérfanas).
pub async fn execute(input: Input) -> Result<Output, AppError> {
    let pass_hash = hash_password(&input.password).await?;
    let (token, token_hash) = generate_token();

    // Una sola conexión para todo: BEGIN/COMMIT solo valen sobre la misma.
    db::tx(|c| Box::pin(async move {
        let role_id: Uuid = db::req(
            c.query_opt(
                r#"
                SELECT id
                FROM roles
                WHERE name = $1
                "#,
                &[&"user"],
            )
            .await?,
            || AppError::internal("seed incompleto: falta el rol 'user'"),
        )?
        .get(0);
        let device_type_id: Uuid = db::req(
            c.query_opt(
                r#"
                SELECT id
                FROM device_types
                WHERE name = $1
                "#,
                &[&"web"],
            )
            .await?,
            || AppError::internal("seed incompleto: falta el device_type 'web'"),
        )?
        .get(0);

        let user_id: Uuid = db::one_en(
            c,
            r#"
            INSERT INTO users (username, pass_hash, email, role_id)
            VALUES ($1, $2, $3, $4)
            RETURNING id
            "#,
            &[&input.username, &pass_hash, &input.email, &role_id],
        )
        .await?
        .get(0);

        let parts = super::utils::split_names(&input.first_name, &input.middle_names, &input.last_names);
        let kinds: Vec<&str> = parts.iter().map(|p| p.kind).collect();
        let names: Vec<&str> = parts.iter().map(|p| p.name).collect();
        let positions: Vec<i16> = parts.iter().map(|p| p.position).collect();
        c.execute(
            r#"
            INSERT INTO user_names (user_id, kind, name, position)
            SELECT $1::UUID, t.k, t.n, t.p
            FROM UNNEST($2::TEXT[], $3::TEXT[], $4::INT2[]) AS t (k, n, p)
            "#,
            &[&user_id, &kinds, &names, &positions],
        )
        .await?;

        let fp = hash_token(&format!("register-{user_id}"));
        let device_id: Uuid = db::one_en(
            c,
            r#"
            INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent)
            VALUES ($1, $2, 'posta-register')
            RETURNING id
            "#,
            &[&device_type_id, &fp],
        )
        .await?
        .get(0);

        c.execute(
            r#"
            INSERT INTO sessions (user_id, device_id, token_hash, expires_at)
            VALUES ($1, $2, $3, NOW() + INTERVAL '30 days')
            "#,
            &[&user_id, &device_id, &token_hash],
        )
        .await?;

        tracing::info!(%user_id, "usuario registrado");
        Ok(Output { token, user_id })
    }))
    .await
}

/// ===========================================================================
/// Ruta: el service pelado. created() valida, ejecuta y responde 201;
/// los tipos Input/Output se infieren solos, por eso no se escriben acá.
/// ===========================================================================
/// Registra `POST /register` en el registro único. Los tipos se infieren del
/// service, por eso la firma no los nombra; los nombres de la spec sí van
/// explícitos porque la doc necesita el alias (`RegisterInput`, no `Input`).
pub fn route() -> Entry {
    created(
        "/register",
        Access::Public,
        "Crea una cuenta y emite su sesión inicial",
        "Auth",
        Some(
            "Crea usuario, nombres, dispositivo y sesión (30 días) en una transacción: todo o nada.\n\n* `400`: el cuerpo no pasó validación o vino incompleto.\n* `409`: el username o el email ya pertenecen a otra cuenta.\n* El token es portador (`Authorization: Bearer`): se exhibe una sola vez.",
        ),
        Some("RegisterInput"),
        Some(r#"{"username":"juan_perez","email":"juan@example.com","password":"clave1234","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#),
        &[
            DocResponse {
                code: 201,
                schema: "RegisterOutput",
                about: "Cuenta creada; el token abre la sesión inicial (30 días).",
                example: Some(r#"{"token":"ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12","user_id":"123e4567-e89b-12d3-a456-426614174000"}"#),
            },
            DocResponse {
                code: 400,
                schema: "ErrorEnvelope",
                about: "El cuerpo no pasó validación o vino incompleto.",
                example: Some(r#"{"error":{"code":"VALIDATION","message":"Datos inválidos: username: el usuario mide 3 a 30 caracteres"}}"#),
            },
            DocResponse {
                code: 409,
                schema: "ErrorEnvelope",
                about: "El username o el email ya pertenecen a otra cuenta.",
                example: Some(r#"{"error":{"code":"CONFLICT","message":"Conflicto: El username ya existe"}}"#),
            },
            DocResponse {
                code: 500,
                schema: "ErrorEnvelope",
                about: "Fallo interno: el detalle queda en el log, al cliente va mensaje genérico.",
                example: Some(r#"{"error":{"code":"INTERNAL","message":"Error interno del servidor"}}"#),
            },
        ],
        execute,
    )
}
