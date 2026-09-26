//! Puerta de persistencia de postas: todo SQL del dominio vive acá,
//! inline en cada call-site. El service pasa dominio y recibe tipos;
//! ningún desempaquetado manual de filas sale de este módulo.

use uuid::Uuid;

use crate::modules::postas::contracts::{Categoria, Posta, PostaItem, Zona};
use crate::utils::db::{FromRow, UserId};
use crate::utils::error::AppError;

/// Marca filas de `postas`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct PostaRow;

/// Id tipado de `postas`.
pub type PostId = crate::utils::db::Id<PostaRow>;

/// Columnas de `v_postas_activas` que lee el feed y el detalle de escritura.
const COLUMNAS: &str = "id, author_id, author_username, categoria, titulo, cuerpo, tag, foto, lat, lng, zone, pos_x, pos_y, regla_resolucion, resolved, reservada, estilo, created_at, expires_at";

/// Puerta de `postas`: feed, alta, resolución y baja lógica.
/// Decide nada de negocio, solo persiste; falla con `AppError`.
pub struct Postas;

impl Postas {
    /// Lista la cartelera activa (no borradas, no resueltas, vigentes), de
    /// nuevas a viejas, con tope y salto (`limit` máx 200, `offset` desde 0).
    pub async fn listar(limit: i64, offset: i64) -> Result<Vec<Posta>, AppError> {
        let sql = format!("SELECT {COLUMNAS} FROM v_postas_activas ORDER BY created_at DESC LIMIT $1 OFFSET $2");
        let filas = crate::utils::db::query(&sql, &[&limit, &offset]).await?;
        filas.iter().map(Posta::from_row).collect()
    }

    pub async fn contar() -> Result<i64, AppError> {
        let fila = crate::utils::db::query_one("SELECT COUNT(*) AS total FROM v_postas_activas", &[]).await?;
        fila.try_get::<_, i64>("total")
            .map_err(|e| AppError::internal(e.to_string()))
    }

    /// Lee una posta activa por id (la usa el alta y la resolución para
    /// devolver la fila en formato de feed). `None` si no está activa.
    pub async fn activa_por_id(id: &Uuid) -> Result<Option<Posta>, AppError> {
        let sql = format!("SELECT {COLUMNAS} FROM v_postas_activas WHERE id = $1");
        let fila = crate::utils::db::query_opt(&sql, &[&id]).await?;
        fila.map(|r| Posta::from_row(&r)).transpose()
    }

    /// Lee una posta por id con autor y categoría, sin filtro de
    /// actividad (la usa la resolución para devolver la fila recién marcada).
    /// `None` si no existe o está borrada.
    pub async fn por_id(id: &Uuid) -> Result<Option<Posta>, AppError> {
        let sql = "SELECT p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.foto, p.lat, p.lng, p.zone, p.pos_x, p.pos_y, p.regla_resolucion, p.resolved, (p.reservada_por IS NOT NULL AND p.reservada_at > now() - interval '24 hours') AS reservada, p.estilo::TEXT AS estilo, p.created_at, p.expires_at
            FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id
            WHERE p.id = $1 AND p.deleted = FALSE"
            .to_string();
        let fila = crate::utils::db::query_opt(&sql, &[&id]).await?;
        fila.map(|r| Posta::from_row(&r)).transpose()
    }
    /// Lee el detalle público por id: no borrada y vigente (devuelve la
    /// fila aunque esté resuelta, el frontend las muestra atenuadas).
    /// `None` si no existe, está borrada o expiró (sin oráculo).
    pub async fn detalle_por_id(id: &Uuid) -> Result<Option<Posta>, AppError> {
        let sql = "SELECT p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.foto, p.lat, p.lng, p.zone, p.pos_x, p.pos_y, p.regla_resolucion, p.resolved, (p.reservada_por IS NOT NULL AND p.reservada_at > now() - interval '24 hours') AS reservada, p.estilo::TEXT AS estilo, p.created_at, p.expires_at
            FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id
            WHERE p.id = $1 AND p.deleted = FALSE AND (p.expires_at IS NULL OR p.expires_at > now())"
            .to_string();
        let fila = crate::utils::db::query_opt(&sql, &[&id]).await?;
        fila.map(|r| Posta::from_row(&r)).transpose()
    }
    /// Lee los items de una posta ordenados por `position` (vacío si no tiene).
    pub async fn items_por_posta(id: &Uuid) -> Result<Vec<PostaItem>, AppError> {
        let filas = crate::utils::db::query(
            "SELECT kind, label, data::TEXT AS data, position FROM posta_items WHERE posta_id = $1 ORDER BY position",
            &[&id],
        )
        .await?;
        filas.iter().map(PostaItem::from_row).collect()
    }
    pub async fn categoria_id_por_slug(slug: &str) -> Result<Option<Uuid>, AppError> {
        let fila = crate::utils::db::query_opt(
            "SELECT id FROM categorias WHERE slug = $1 AND active = TRUE",
            &[&slug],
        )
        .await?;
        fila
            .map(|r| {
                r.try_get::<_, Uuid>("id")
                    .map_err(|e| AppError::internal(e.to_string()))
            })
            .transpose()
    }

    /// Inserta la posta y devuelve su id. `fija` guarda expires_at NULL
    /// (sin vencimiento); el resto usa el default de 30 días.
    #[allow(clippy::too_many_arguments)]
    pub async fn insertar(
        author: &UserId,
        categoria_id: &Uuid,
        titulo: &str,
        cuerpo: &str,
        tag: &Option<String>,
        foto: &Option<String>,
        zone: &Option<String>,
        lat: &Option<f64>,
        lng: &Option<f64>,
        regla: &str,
        estilo: &str,
    ) -> Result<Uuid, AppError> {
        let fila = crate::utils::db::query_one(
            r#"
            INSERT INTO postas (author_id, categoria_id, titulo, cuerpo, tag, foto, zone, lat, lng, regla_resolucion, expires_at, estilo)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CASE WHEN $10 = 'fija' THEN NULL ELSE now() + interval '30 days' END, ($11::TEXT)::JSONB)
            RETURNING id
            "#,
            &[&author, &categoria_id, &titulo, &cuerpo, &tag, &foto, &zone, &lat, &lng, &regla, &estilo],
        )
        .await?;
        fila.try_get::<_, Uuid>("id")
            .map_err(|e| AppError::internal(e.to_string()))
    }

    /// Lee el estado propio para resolver: regla y si ya está resuelta.
    /// Solo ve filas del autor, no borradas (`None` en otro caso, sin oráculo).
    pub async fn estado_propio(
        id: &Uuid,
        author: &UserId,
    ) -> Result<Option<(String, bool)>, AppError> {
        let fila = crate::utils::db::query_opt(
            "SELECT regla_resolucion, resolved FROM postas WHERE id = $1 AND author_id = $2 AND deleted = FALSE",
            &[&id, &author],
        )
        .await?;
        fila
            .map(|r| {
                let regla: String = r
                    .try_get("regla_resolucion")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let resolved: bool = r
                    .try_get("resolved")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                Ok((regla, resolved))
            })
            .transpose()
    }

    /// Marca la posta propia como resuelta (la autoría va en el mismo
    /// `UPDATE`: si no es del autor, no toca nada y el service da 404).
    pub async fn resolver(id: &Uuid, author: &UserId) -> Result<u64, AppError> {
        crate::utils::db::execute(
            "UPDATE postas SET resolved = TRUE, resolved_by = $2 WHERE id = $1 AND author_id = $2 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now())",
            &[&id, &author],
        )
        .await
    }

    /// Lee el estado de reserva: autor, quién reservó, cuándo y si está
    /// resuelta. Solo filas visibles (no borrada, vigente); `None` si no existe.
    pub async fn estado_reserva(
        id: &Uuid,
    ) -> Result<Option<(Uuid, Option<Uuid>, Option<chrono::DateTime<chrono::Utc>>, bool, String)>, AppError> {
        let fila = crate::utils::db::query_opt(
            "SELECT author_id, reservada_por, reservada_at, resolved, regla_resolucion FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())",
            &[&id],
        )
        .await?;
        fila
            .map(|r| {
                let author: Uuid = r
                    .try_get("author_id")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let por: Option<Uuid> = r
                    .try_get("reservada_por")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let cuando: Option<chrono::DateTime<chrono::Utc>> = r
                    .try_get("reservada_at")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let resolved: bool = r
                    .try_get("resolved")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let regla: String = r
                    .try_get("regla_resolucion")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                Ok((author, por, cuando, resolved, regla))
            })
            .transpose()
    }

    /// Reclama la reserva si está libre o vencida (una sola sentencia
    /// atómica: toca 1 fila si pudo, 0 si otro la tiene vigente).
    pub async fn reservar(id: &Uuid, quien: &UserId) -> Result<u64, AppError> {
        crate::utils::db::execute(
            "UPDATE postas SET reservada_por = $2, reservada_at = now() WHERE id = $1 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now()) AND (reservada_por IS NULL OR reservada_at <= now() - interval '24 hours')",
            &[&id, &quien],
        )
        .await
    }

    /// Mueve el papelito propio en el tablero común: la autoría va en el
    /// mismo `UPDATE` (defensa en profundidad junto al chequeo del service:
    /// si no es del autor toca 0 filas y el service da 404/403 de siempre).
    pub async fn mover(id: &Uuid, author: &UserId, x: f64, y: f64) -> Result<u64, AppError> {
        crate::utils::db::execute(
            "UPDATE postas SET pos_x = $2, pos_y = $3 WHERE id = $1 AND author_id = $4 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())",
            &[&id, &x, &y, &author],
        )
        .await
    }
    /// Da de baja lógica la posta propia (`deleted = TRUE` en el mismo
    /// `UPDATE` con autoría: ajena no toca nada y el service da 404).
    pub async fn borrar(id: &Uuid, author: &UserId) -> Result<u64, AppError> {
        crate::utils::db::execute(
            "UPDATE postas SET deleted = TRUE, deleted_at = now() WHERE id = $1 AND author_id = $2 AND deleted = FALSE",
            &[&id, &author],
        )
        .await
    }

    /// Edita la posta propia con los campos presentes (autoría y `deleted`
    /// en el mismo `UPDATE`: ajena o borrada no toca nada y el service da 404).
    #[allow(clippy::too_many_arguments)]
    pub async fn editar(
        id: &Uuid,
        author: &UserId,
        categoria_id: &Option<Uuid>,
        titulo: &Option<String>,
        cuerpo: &Option<String>,
        tag: &Option<String>,
        foto: &Option<String>,
        zone: &Option<String>,
        lat: &Option<f64>,
        lng: &Option<f64>,
        estilo: &Option<String>,
    ) -> Result<u64, AppError> {
        crate::utils::db::execute(
            "UPDATE postas SET categoria_id = COALESCE($3, categoria_id), titulo = COALESCE($4, titulo), cuerpo = COALESCE($5, cuerpo), tag = COALESCE($6, tag), foto = COALESCE($7, foto), zone = COALESCE($8, zone), lat = COALESCE($9, lat), lng = COALESCE($10, lng), estilo = COALESCE(($11::TEXT)::JSONB, estilo) WHERE id = $1 AND author_id = $2 AND deleted = FALSE",
            &[&id, &author, &categoria_id, &titulo, &cuerpo, &tag, &foto, &zone, &lat, &lng, &estilo],
        )
        .await
    }
}

/// Puerta de `posta_mensajes`: chat por posta en orden cronológico.
pub struct Mensajes;

impl Mensajes {
    /// ¿La posta está visible para chatear? No borrada y vigente.
    pub async fn posta_visible(id: &Uuid) -> Result<bool, AppError> {
        let fila = crate::utils::db::query_opt(
            "SELECT id FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())",
            &[&id],
        )
        .await?;
        Ok(fila.is_some())
    }

    /// Lista los mensajes en orden cronológico.
    pub async fn listar(
        id: &Uuid,
    ) -> Result<Vec<crate::modules::postas::contracts::mensajes::PostaMensaje>, AppError> {
        use crate::utils::db::FromRow;
        let filas = crate::utils::db::query(
            "SELECT id, author_id, cuerpo, created_at FROM posta_mensajes WHERE posta_id = $1 ORDER BY created_at ASC, id ASC",
            &[&id],
        )
        .await?;
        filas
            .iter()
            .map(crate::modules::postas::contracts::mensajes::PostaMensaje::from_row)
            .collect()
    }

    /// Guarda el mensaje y lo devuelve.
    pub async fn insertar(
        id: &Uuid,
        author: &UserId,
        cuerpo: &str,
    ) -> Result<crate::modules::postas::contracts::mensajes::PostaMensaje, AppError> {
        use crate::utils::db::FromRow;
        let fila = crate::utils::db::query_one(
            "INSERT INTO posta_mensajes (posta_id, author_id, cuerpo) VALUES ($1, $2, $3) RETURNING id, author_id, cuerpo, created_at",
            &[&id, &author, &cuerpo],
        )
        .await?;
        crate::modules::postas::contracts::mensajes::PostaMensaje::from_row(&fila)
    }

    /// Autor de la posta (`None` si no existe o está borrada).
    pub async fn autor_posta(id: &Uuid) -> Result<Option<Uuid>, AppError> {
        let fila = crate::utils::db::query_opt(
            "SELECT author_id FROM postas WHERE id = $1 AND deleted = FALSE",
            &[&id],
        )
        .await?;
        fila
            .map(|r| {
                r.try_get::<_, Uuid>("author_id")
                    .map_err(|e| AppError::internal(e.to_string()))
            })
            .transpose()
    }

    /// ¿Este usuario ya escribió en el chat de la posta?
    pub async fn participo(id: &Uuid, quien: &UserId) -> Result<bool, AppError> {
        let fila = crate::utils::db::query_opt(
            "SELECT id FROM posta_mensajes WHERE posta_id = $1 AND author_id = $2 LIMIT 1",
            &[&id, &quien],
        )
        .await?;
        Ok(fila.is_some())
    }
}

/// Puerta de `categorias`: catálogo activo ordenado para la UI.
pub struct Categorias;

impl Categorias {
    /// Lista el catálogo activo en orden de UI.
    pub async fn listar() -> Result<Vec<Categoria>, AppError> {
        let filas = crate::utils::db::query(
            "SELECT slug, label_es, accent_hex FROM categorias WHERE active = TRUE ORDER BY sort_order, slug",
            &[],
        )
        .await?;
        filas.iter().map(Categoria::from_row).collect()
    }
}

/// Puerta de `plantillas`: esquema de items por categoría.
pub struct Plantillas;

impl Plantillas {
    /// Lee el esquema de una categoría por slug (`None` si no hay fila).
    pub async fn por_categoria(slug: &str) -> Result<Option<crate::modules::postas::contracts::Plantilla>, AppError> {
        use crate::utils::db::FromRow;
        let fila = crate::utils::db::query_opt(
            "SELECT c.slug AS categoria, pl.esquema::TEXT AS esquema FROM plantillas pl JOIN categorias c ON c.id = pl.categoria_id WHERE c.slug = $1",
            &[&slug],
        )
        .await?;
        fila.map(|r| crate::modules::postas::contracts::Plantilla::from_row(&r))
            .transpose()
    }

    /// Guarda los items del alta en `posta_items` (positions 1..N).
    pub async fn insertar_items(
        posta_id: &uuid::Uuid,
        items: &[crate::modules::postas::contracts::crear::PostaItemInput],
    ) -> Result<(), AppError> {
        for (pos, it) in items.iter().enumerate() {
            let data = serde_json::to_string(&it.data)
                .map_err(|e| AppError::internal(format!("item roto: {e}")))?;
            let p = pos as i16 + 1;
            crate::utils::db::execute(
                "INSERT INTO posta_items (posta_id, kind, label, data, position) VALUES ($1, $2, $3, ($4::TEXT)::JSONB, $5)",
                &[&posta_id, &it.kind, &it.label, &data, &p],
            )
            .await?;
        }
        Ok(())
    }
}

/// Puerta de `zones`: trae los polígonos para el point-in-polygon en Rust.
pub struct Zonas;

impl Zonas {
    /// Lista el catálogo de zonas (código y nombre) para la UI.
    pub async fn catalogo() -> Result<Vec<Zona>, AppError> {
        let filas = crate::utils::db::query("SELECT code, name, country FROM zones ORDER BY code", &[]).await?;
        filas.iter().map(Zona::from_row).collect()
    }

    /// Lista nombre, código y boundary de las zonas con polígono
    /// (`[[lat, lng], ...]`). Las zonas nombradas sin polígono (boundary NULL:
    /// existen en catálogo y banderas pero no verifican) se saltean acá, por
    /// eso verificar/autoresolve dan fuera/NULL aunque la ciudad exista por nombre.
    pub async fn boundaries() -> Result<Vec<(String, String, String, serde_json::Value)>, AppError> {
        let filas = crate::utils::db::query("SELECT code, name, country, boundary::TEXT AS boundary FROM zones WHERE boundary IS NOT NULL", &[]).await?;
        filas
            .iter()
            .map(|r| {
                let name: String = r
                    .try_get("name")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let code: String = r
                    .try_get("code")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let country: String = r
                    .try_get("country")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let boundary_raw: String = r
                    .try_get("boundary")
                    .map_err(|e| AppError::internal(e.to_string()))?;
                let boundary: serde_json::Value = serde_json::from_str(&boundary_raw)
                    .map_err(|e| AppError::internal(format!("boundary roto: {e}")))?;
                Ok((name, code, country, boundary))
            })
            .collect()
    }
}
