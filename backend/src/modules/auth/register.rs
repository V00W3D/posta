use serde::{Deserialize, Serialize};
use uuid::Uuid;
use validator::{Validate, ValidationErrors};

use utoipa::ToSchema;

use crate::modules::auth::users::{Devices, NameColumns, Sessions, Users};
use crate::utils::routes::{Access, Endpoint, ErrorCase, Method, post, public};
use crate::utils::{
    crypto::{generate_token, hash_password},
    db::{self, DbConn, DeviceTypeId, RoleId},
    error::AppError,
};
use crate::utils::values::{Email, LastNames, MiddleNames, Password, PersonName, Username};

// La normalización vive en cada value object (utils::values) y la validación
// en sus `check`, llamados desde los atributos; el service no valida.
/// Datos para crear una cuenta. Todo es obligatorio salvo `middle_names`.
#[derive(Deserialize, Serialize, Debug, ToSchema)]
#[schema(as = RegisterInput)]
pub struct Input {
    /// Nombre de usuario único, de 3 a 30 caracteres.
    #[schema(value_type = String)]
    pub username: Username,
    /// Correo único; se guarda en minúsculas.
    #[schema(value_type = String)]
    pub email: Email,
    /// Clave de 8 caracteres como mínimo; se guarda con hash, nunca en claro.
    #[serde(skip_serializing)]
    pub password: Password,
    /// Nombre de pila, de 1 a 100 caracteres.
    #[schema(value_type = String)]
    pub first_name: PersonName,
    /// Segundos nombres en orden. Puede venir vacío.
    #[serde(default)]
    #[schema(value_type = Vec<String>)]
    pub middle_names: MiddleNames,
    /// Apellidos en orden, al menos uno.
    #[schema(value_type = Vec<String>)]
    pub last_names: LastNames,
}

// La validación es a mano para que el 400 diga exactamente lo mismo que antes:
// `nested` o `custom` del derive cambian el formato (`campo.subcampo: …`) o
// exigen `Serialize` en `Password`, que no se serializa a propósito.
impl Validate for Input {
    fn validate(&self) -> Result<(), ValidationErrors> {
        let mut errores = ValidationErrors::new();
        if let Err(e) = Username::check(&self.username) {
            errores.add("username", e);
        }
        if let Err(e) = Email::check(&self.email) {
            errores.add("email", e);
        }
        if let Err(e) = Password::check(&self.password) {
            errores.add("password", e);
        }
        if let Err(e) = PersonName::check(&self.first_name) {
            errores.add("first_name", e);
        }
        if let Err(e) = MiddleNames::check(&self.middle_names) {
            errores.add("middle_names", e);
        }
        if let Err(e) = LastNames::check(&self.last_names) {
            errores.add("last_names", e);
        }
        if errores.is_empty() { Ok(()) } else { Err(errores) }
    }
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

/// Declara `POST /register` en el registro único.
pub struct Register;

impl Endpoint for Register {
    type Input = Input;
    type Output = Output;
    const METHOD: Method = post;
    const ACCESS: Access = public;
    const ABOUT: &'static str = "Crea una cuenta y emite su sesión inicial";
    const TAG: &'static str = "Auth";
    const DOCS: Option<&'static str> = Some(
        "Crea usuario, nombres, dispositivo y sesión en una transacción: todo o nada. El token se exhibe una sola vez.",
    );
    const REQUEST: Option<&'static str> = Some("RegisterInput");
    const REQUEST_EXAMPLE: Option<&'static str> = Some(
        r#"{
  "username": "juan_perez",
  "email": "juan@example.com",
  "password": "clave1234",
  "first_name": "Juan",
  "middle_names": [],
  "last_names": ["Perez"]
}"#,
    );
    const SUCCESS_SCHEMA: &'static str = "RegisterOutput";
    const SUCCESS_ABOUT: &'static str = "Cuenta creada; el token abre la sesión inicial (30 días).";
    const SUCCESS_EXAMPLE: Option<&'static str> = Some(
        r#"{
  "token": "ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12ab12",
  "user_id": "123e4567-e89b-12d3-a456-426614174000"
}"#,
    );
    const ERRORS: &'static [ErrorCase] = &[ErrorCase {
        code: 409,
        about: "El username o el email ya pertenecen a otra cuenta.",
        example: Some(
            r#"{"error":{"code":"CONFLICT","message":"Conflicto: El username ya existe"}}"#,
        ),
    }];
    async fn execute(input: Input) -> Result<Output, AppError> {
        // Crea usuario, nombres, dispositivo y sesión en una transacción (todo o nada).
        // Falla con Conflict si username/email están tomados, o Internal si falta el seed.
        let pass_hash = hash_password(&input.password.into_inner()).await?;
        let (token, token_hash) = generate_token();
        db::tx(async |c| {
            let role_id: RoleId = c.seed_id("roles", "user").await?;
            let device_type_id: DeviceTypeId = c.seed_id("device_types", "web").await?;

            let user_id = Users::create(
                c,
                &input.username.0,
                &pass_hash,
                &input.email.0,
                &role_id,
            )
            .await?;

            Users::save_names(
                c,
                &user_id,
                &NameColumns::new(&input.first_name.0, &input.middle_names.0, &input.last_names.0),
            )
            .await?;

            let device_id =
                Devices::create(c, &device_type_id, &Devices::fingerprint(&user_id)).await?;

            Sessions::open(c, &user_id, &device_id, &token_hash).await?;

            let uid = user_id.into_uuid();
            tracing::info!(%uid, "usuario registrado");
            Ok(Output {
                token,
                user_id: uid,
            })
        })
        .await
    }
}
