// TYPE: Declarative/Data
// ROLE: SQL centralizado — única fuente para preparar y testear tipos.
// RESPONSIBILITY: Constantes con cada sentencia usada en services.

pub const INSERT_USER: &str = "INSERT INTO users (username, pass_hash, email, role_id, nationality_id) VALUES ($1, $2, $3, $4, $5) RETURNING id";
pub const INSERT_USER_NAMES: &str = "INSERT INTO user_names (user_id, kind, name, position) SELECT $1::uuid, t.k, t.n, t.p FROM UNNEST($2::text[], $3::text[], $4::int2[]) AS t(k, n, p)";
pub const INSERT_DEVICE: &str = "INSERT INTO devices (device_type_id, fingerprint_hash, last_user_agent) VALUES ($1, $2, 'posta-register') RETURNING id";
pub const INSERT_SESSION: &str = "INSERT INTO sessions (user_id, device_id, token_hash, expires_at) VALUES ($1, $2, $3, now() + interval '30 days')";
pub const SELECT_ROLE: &str = "SELECT id FROM roles WHERE name = $1";
pub const SELECT_NATIONALITY: &str = "SELECT id FROM nationalities WHERE iso2 = $1";
pub const SELECT_DEVICE_TYPE: &str = "SELECT id FROM device_types WHERE name = $1";

#[cfg(test)]
mod tests {
    use super::*;
    use tokio_postgres::{NoTls, types::Type};

    #[tokio::test]
    async fn register_sql_types() {
        let url = std::env::var("TEST_DATABASE_URL").unwrap_or_else(|_| {
            std::env::var("DATABASE_URL").expect("TEST_DATABASE_URL o DATABASE_URL")
        });
        let (client, conn) = tokio_postgres::connect(&url, NoTls).await.unwrap();
        tokio::spawn(async move {
            let _ = conn.await;
        });
        let cases = [
            (
                INSERT_USER,
                vec![Type::TEXT, Type::TEXT, Type::TEXT, Type::UUID, Type::UUID],
            ),
            (
                INSERT_USER_NAMES,
                vec![
                    Type::UUID,
                    Type::TEXT_ARRAY,
                    Type::TEXT_ARRAY,
                    Type::INT2_ARRAY,
                ],
            ),
        ];
        for (sql, expected) in cases {
            let stmt = client.prepare(sql).await.unwrap();
            assert_eq!(stmt.params(), expected.as_slice(), "SQL: {}", sql);
        }
    }
}
