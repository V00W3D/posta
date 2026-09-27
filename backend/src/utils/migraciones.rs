// Corre las migraciones versionadas de `sql/migraciones/` al arrancar: crea la
// tabla `migraciones`, aplica lo pendiente en orden (una transacción por
// archivo) y aborta el arranque si algo falla. El `down` es solo manual vía
// el binario `migrar`. Sin dependencias nuevas: los .sql van embebidos con
// `include_str!` y las consultas usan el pool existente.

// Una entrada por migración: versión, nombre lindo y ambos sentidos.
// Para agregar la 0002: una línea acá + los dos archivos .sql.
struct Migracion {
    version: i32,
    nombre: &'static str,
    up: &'static str,
    down: &'static str,
}

// El orden del array ES el orden de aplicación: mantener numerado.
const MIGRACIONES: &[Migracion] = &[
    Migracion {
        version: 1,
        nombre: "base",
        up: include_str!("../../sql/migraciones/0001_base.up.sql"),
        down: include_str!("../../sql/migraciones/0001_base.down.sql"),
    },
    Migracion {
        version: 2,
        nombre: "sesiones",
        up: include_str!("../../sql/migraciones/0002_sesiones.up.sql"),
        down: include_str!("../../sql/migraciones/0002_sesiones.down.sql"),
    },
    Migracion {
        version: 3,
        nombre: "indices",
        up: include_str!("../../sql/migraciones/0003_indices.up.sql"),
        down: include_str!("../../sql/migraciones/0003_indices.down.sql"),
    },
    Migracion {
        version: 4,
        nombre: "quitar_reserva",
        up: include_str!("../../sql/migraciones/0004_quitar_reserva.up.sql"),
        down: include_str!("../../sql/migraciones/0004_quitar_reserva.down.sql"),
    },
];

/// Error de migración con mensaje apto para abortar el arranque.
#[derive(Debug, thiserror::Error)]
pub enum MigrarError {
    /// No se pudo pedir conexión del pool (¿Postgres caído?).
    #[error("sin conexión para migrar: {0}")]
    Pool(#[source] deadpool_postgres::PoolError),
    /// Falló el SQL de la migración indicada: el arranque se aborta.
    #[error("migración {version:04}_{nombre} ({sentido}) falló: {causa}")]
    Sql {
        version: i32,
        nombre: String,
        sentido: &'static str,
        causa: String,
    },
}

/// Aplica las migraciones pendientes en orden; cada archivo corre en su propia
/// transacción y queda registrado en `migraciones(version)`. Idempotente: si
/// todo ya está aplicado, no toca nada.
pub async fn migrar(pool: &deadpool_postgres::Pool) -> Result<Vec<i32>, MigrarError> {
    let c = pool.get().await.map_err(MigrarError::Pool)?;
    c.batch_execute(
        "CREATE TABLE IF NOT EXISTS migraciones (
            version     INTEGER PRIMARY KEY,
            aplicada_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )",
    )
    .await
    .map_err(|e| MigrarError::Sql {
        version: 0,
        nombre: "tabla migraciones".to_string(),
        sentido: "up",
        causa: e.to_string(),
    })?;
    let filas = c
        .query("SELECT version FROM migraciones", &[])
        .await
        .map_err(|e| MigrarError::Sql {
            version: 0,
            nombre: "lectura de migraciones".to_string(),
            sentido: "up",
            causa: e.to_string(),
        })?;
    let aplicadas: Vec<i32> = filas.iter().map(|f| f.get(0)).collect();
    let mut hechas = Vec::new();
    for m in MIGRACIONES {
        if aplicadas.contains(&m.version) {
            continue;
        }
        aplicar(pool, m, "up", m.up).await?;
        tracing::info!("migración {:04}_{} aplicada", m.version, m.nombre);
        hechas.push(m.version);
    }
    Ok(hechas)
}

/// Revierte las últimas `n` migraciones aplicadas (solo uso manual desde el
/// binario `migrar`: nunca corre en el arranque).
pub async fn revertir(pool: &deadpool_postgres::Pool, n: usize) -> Result<Vec<i32>, MigrarError> {
    let c = pool.get().await.map_err(MigrarError::Pool)?;
    let filas = c
        .query(
            "SELECT version FROM migraciones ORDER BY version DESC LIMIT $1",
            &[&(n as i64)],
        )
        .await
        .map_err(|e| MigrarError::Sql {
            version: 0,
            nombre: "lectura de migraciones".to_string(),
            sentido: "down",
            causa: e.to_string(),
        })?;
    let versiones: Vec<i32> = filas.iter().map(|f| f.get(0)).collect();
    let mut revertidas = Vec::new();
    for v in versiones {
        let m = MIGRACIONES
            .iter()
            .find(|m| m.version == v)
            .ok_or_else(|| MigrarError::Sql {
                version: v,
                nombre: "desconocida".to_string(),
                sentido: "down",
                causa: "está aplicada pero no hay archivo .down.sql para ella".to_string(),
            })?;
        aplicar(pool, m, "down", m.down).await?;
        tracing::info!("migración {:04}_{} revertida", m.version, m.nombre);
        revertidas.push(v);
    }
    Ok(revertidas)
}

/// Corre un archivo en transacción propia y registra (up) o borra (down) la
/// fila en `migraciones`. Si el SQL falla, hace ROLLBACK y el arranque aborta.
async fn aplicar(
    pool: &deadpool_postgres::Pool,
    m: &Migracion,
    sentido: &'static str,
    sql: &str,
) -> Result<(), MigrarError> {
    let causa = |e: tokio_postgres::Error| MigrarError::Sql {
        version: m.version,
        nombre: m.nombre.to_string(),
        sentido,
        causa: e.to_string(),
    };
    let c = pool.get().await.map_err(MigrarError::Pool)?;
    c.batch_execute("BEGIN").await.map_err(causa)?;
    let res: Result<(), tokio_postgres::Error> = async {
        c.batch_execute(sql).await?;
        if sentido == "up" {
            c.execute(
                "INSERT INTO migraciones (version) VALUES ($1) ON CONFLICT DO NOTHING",
                &[&m.version],
            )
            .await?;
        } else {
            c.execute("DELETE FROM migraciones WHERE version = $1", &[&m.version])
                .await?;
        }
        c.batch_execute("COMMIT").await?;
        Ok(())
    }
    .await;
    if let Err(e) = res {
        let _ = c.batch_execute("ROLLBACK").await;
        return Err(causa(e));
    }
    Ok(())
}

/// Versiones con archivo conocido que todavía no están aplicadas.
pub async fn pendientes(pool: &deadpool_postgres::Pool) -> Result<Vec<i32>, MigrarError> {
    let c = pool.get().await.map_err(MigrarError::Pool)?;
    c.batch_execute(
        "CREATE TABLE IF NOT EXISTS migraciones (
            version     INTEGER PRIMARY KEY,
            aplicada_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )",
    )
    .await
    .map_err(|e| MigrarError::Sql {
        version: 0,
        nombre: "tabla migraciones".to_string(),
        sentido: "up",
        causa: e.to_string(),
    })?;
    let filas = c
        .query("SELECT version FROM migraciones", &[])
        .await
        .map_err(|e| MigrarError::Sql {
            version: 0,
            nombre: "lectura de migraciones".to_string(),
            sentido: "up",
            causa: e.to_string(),
        })?;
    let aplicadas: Vec<i32> = filas.iter().map(|f| f.get(0)).collect();
    Ok(MIGRACIONES
        .iter()
        .filter(|m| !aplicadas.contains(&m.version))
        .map(|m| m.version)
        .collect())
}

/// Corre `seed.sql` (idempotente) DESPUÉS de migrar, solo si `POSTA_SEED=1`.
/// En dev local se usa para el catálogo base; en prod con datos, no.
pub async fn sembrar_si_pide(pool: &deadpool_postgres::Pool) -> Result<bool, MigrarError> {
    if !crate::utils::config::get().seed {
        return Ok(false);
    }
    let c = pool.get().await.map_err(MigrarError::Pool)?;
    c.batch_execute(include_str!("../../sql/seed.sql"))
        .await
        .map_err(|e| MigrarError::Sql {
            version: 0,
            nombre: "seed.sql".to_string(),
            sentido: "up",
            causa: e.to_string(),
        })?;
    tracing::info!("seed aplicado (POSTA_SEED=1)");
    Ok(true)
}
