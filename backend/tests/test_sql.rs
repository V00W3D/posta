use tokio_postgres::{NoTls, types::Type};

#[tokio::test]
async fn register_sql_types() {
    let Ok(url) = std::env::var("TEST_DATABASE_URL").or_else(|_| std::env::var("DATABASE_URL"))
    else {
        eprintln!("sin TEST_DATABASE_URL ni DATABASE_URL: salto register_sql_types");
        return;
    };
    let (client, conn) = tokio_postgres::connect(&url, NoTls).await.unwrap();
    tokio::spawn(async move {
        let _ = conn.await;
    });
    let cases = [
        (
            r#"
            INSERT INTO users (username, pass_hash, email, role_id, phone, sex_id)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id
            "#,
            vec![
                Type::TEXT,
                Type::TEXT,
                Type::TEXT,
                Type::UUID,
                Type::TEXT,
                Type::UUID,
            ],
        ),
        (
            r#"
            INSERT INTO user_names (user_id, kind, name, position)
            SELECT $1::UUID, t.k, t.n, t.p
            FROM UNNEST($2::TEXT[], $3::TEXT[], $4::INT2[]) AS t (k, n, p)
            "#,
            vec![
                Type::UUID,
                Type::TEXT_ARRAY,
                Type::TEXT_ARRAY,
                Type::INT2_ARRAY,
            ],
        ),
        (
            r#"
            UPDATE refresh_tokens SET revocado_at = now() WHERE user_id = $1 AND revocado_at IS NULL
            "#,
            vec![Type::UUID],
        ),
    ];
    for (sql, expected) in cases {
        let stmt = client.prepare(sql).await.unwrap();
        assert_eq!(stmt.params(), expected.as_slice(), "SQL: {}", sql);
    }
}
