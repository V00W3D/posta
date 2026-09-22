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
            "INSERT INTO users (username, pass_hash, email, role_id, nationality_id) VALUES ($1, $2, $3, $4, $5) RETURNING id",
            vec![Type::TEXT, Type::TEXT, Type::TEXT, Type::UUID, Type::UUID],
        ),
        (
            "INSERT INTO user_names (user_id, kind, name, position) SELECT $1::uuid, t.k, t.n, t.p FROM UNNEST($2::text[], $3::text[], $4::int2[]) AS t(k, n, p)",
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
