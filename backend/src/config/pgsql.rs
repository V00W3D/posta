// TYPE: Functional
// ROLE: PostgreSQL con una sola conexión lista para consumir.
// RESPONSIBILITY: Conectar una vez al arrancar y exponer client(). Sin pool,
//                  sin checkout, sin let c: db::query lo usa directo y el
//                  BEGIN/COMMIT en String vale porque todo pasa por acá.
//                  Nota honesta: las escrituras se serializan en esta conexión;
//                  para el tráfico de este TFI sobra, y se mide antes de cambiar.
// MAIN OPERATION: init(), client().

use std::sync::OnceLock;

use tokio_postgres::{Client, NoTls};

static CLIENT: OnceLock<Client> = OnceLock::new();

#[derive(Debug, thiserror::Error)]
pub enum DbInitError {
    #[error("DATABASE_URL no se pudo leer")]
    Parse(#[source] tokio_postgres::Error),
    #[error("conexión a Postgres falló")]
    Connect(#[source] tokio_postgres::Error),
    #[error("SELECT 1 falló")]
    Select(#[source] tokio_postgres::Error),
}

pub async fn init() -> Result<(), DbInitError> {
    let url = &crate::utils::config::get().database_url;
    url.parse::<tokio_postgres::Config>().map_err(DbInitError::Parse)?;
    let (client, conn) = tokio_postgres::connect(url, NoTls).await.map_err(DbInitError::Connect)?;
    tokio::spawn(async move {
        if let Err(e) = conn.await {
            eprintln!("conexión pg cortada: {e}");
        }
    });
    client.simple_query("SELECT 1").await.map_err(DbInitError::Select)?;
    let _ = CLIENT.set(client);
    Ok(())
}

pub fn client() -> &'static Client {
    CLIENT.get().expect("pgsql::init() antes de usar la base")
}
