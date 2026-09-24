use serde::{Deserialize, Serialize};
use uuid::Uuid;
use validator::Validate;

use utoipa::ToSchema;

use crate::utils::normalize;
use crate::utils::{crypto::{generate_token, hash_password, hash_token}, db, error::AppError};
use crate::utils::routes::{Access, Endpoint, ErrorCase, Method};
use crate::utils::routes::{Entry, endpoint_of};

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

/// Columnas ya listas para el `UNNEST` de `user_names`.
struct Columnas<'a> {
    kinds: Vec<&'a str>,
    names: Vec<&'a str>,
    positions: Vec<i16>,
}

/// Parte los nombres ya limpios en las columnas que pide el `UNNEST` de
/// `user_names` (`position` es `i16` porque la columna es `SMALLINT`).
fn split_names<'a>(first: &'a str, middle: &'a [String], last: &'a [String]) -> Columnas<'a> {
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
    Columnas { kinds, names, positions }
}

/// Declara `POST /register` en el registro único.
pub struct Register;

impl Endpoint for Register {
    type Input = Input;
    type Output = Output;
    const METHOD: Method = Method::Post;
    const PATH: &'static str = "/register";
    const ACCESS: Access = Access::Public;
    const ABOUT: &'static str = "Crea una cuenta y emite su sesión inicial";
    const TAG: &'static str = "Auth";
    const DOCS: Option<&'static str> = Some(
        "Crea usuario, nombres, dispositivo y sesión (30 días) en una transacción: todo o nada.\n\n* `400`: el cuerpo no pasó validación o vino incompleto.\n* `409`: el username o el email ya pertenecen a otra cuenta.\n* El token es portador (`Authorization: Bearer`): se exhibe una sola vez.",
    );
    const REQUEST: Option<&'static str> = Some("RegisterInput");
    const REQUEST_EXAMPLE: Option<&'static str> = Some(r#"{"username":"juan_perez","email":"juan@example.com","password":"clave1234","first_name":"Juan","middle_names":[],"last_names":["Perez"]}"#);
    const SUCCESS_SCHEMA: &'static str = "RegisterOutput";
    const SUCCESS_ABOUT: &'static str = "Cuenta creada; el token abre la sesión inicial (30 días).";
    const SUCCESS_EXAMPLE: Option<&'static str> = Some(r#"{"token":"ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12","user_id":"123e4567-e89b-12d3-a456-426614174000"}"#);
    const ERRORS: &'static [ErrorCase] = &[ErrorCase {
        code: 409,
        about: "El username o el email ya pertenecen a otra cuenta.",
        example: Some(r#"{"error":{"code":"CONFLICT","message":"Conflicto: El username ya existe"}}"#),
    }];
    async fn execute(input: Input) -> Result<Output, AppError> {
        // Crea usuario, nombres, dispositivo y sesión en una transacción (todo o nada).
        // Falla con Conflict si username/email están tomados, o Internal si falta el seed.
        let pass_hash = hash_password(&input.password).await?;
        let (token, token_hash) = generate_token();
        db::tx(async |c| {
            let role_id: Uuid = db::seed(c, "roles", "user").await?.get(0);
            let device_type_id: Uuid = db::seed(c, "device_types", "web").await?.get(0);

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

            let cols = split_names(&input.first_name, &input.middle_names, &input.last_names);
            c.execute(
                r#"
                INSERT INTO user_names (user_id, kind, name, position)
                SELECT $1::UUID, t.k, t.n, t.p
                FROM UNNEST($2::TEXT[], $3::TEXT[], $4::INT2[]) AS t (k, n, p)
                "#,
                &[&user_id, &cols.kinds, &cols.names, &cols.positions],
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
        })
        .await
    }
}

/// Registra `POST /register` en el registro único.
pub fn route() -> Entry {
    endpoint_of::<Register>()
}
