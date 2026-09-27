-- TYPE: Declarative/Data
-- ROLE: Migración 0004 — retira la reserva de postas (decisión del dueño: chat con el vendedor, sin reserva).
-- RESPONSIBILITY: Soltar reservada_por/reservada_at y recrear v_postas_activas sin la columna reservada.
-- DEFINES: migraciones/0004_quitar_reserva (up quita, down restaura).
-- NOTA: Sin pérdida irrecuperable: la reserva era efímera (vigencia 24 h) y ningún otro endpoint la lee.
-- Orden: primero se suelta y recrea la vista sin la columna (OR REPLACE no
-- puede quitar columnas, y el DROP de columna falla por dependencia).
DROP VIEW IF EXISTS v_postas_activas;
CREATE VIEW v_postas_activas AS
SELECT
    p.id,
    p.author_id,
    u.username AS author_username,
    c.slug AS categoria,
    c.label_es AS categoria_label_es,
    c.label_en AS categoria_label_en,
    c.accent_hex AS categoria_accent_hex,
    c.icon AS categoria_icon,
    p.titulo,
    p.cuerpo,
    p.tag,
    p.foto,
    p.lat,
    p.lng,
    p.zone,
    p.pos_x,
    p.pos_y,
    p.regla_resolucion,
    p.resolved,
    p.estilo::TEXT AS estilo,
    p.created_at,
    p.expires_at
FROM postas p
JOIN users u ON u.id = p.author_id
JOIN categorias c ON c.id = p.categoria_id
WHERE p.deleted = FALSE
  AND p.resolved = FALSE
  AND (p.expires_at IS NULL OR p.expires_at > now());
ALTER TABLE postas DROP COLUMN IF EXISTS reservada_por;
ALTER TABLE postas DROP COLUMN IF EXISTS reservada_at;
