-- TYPE: Declarative/Data
-- ROLE: Reversión de la migración 0004.
-- RESPONSIBILITY: Restaurar reservada_por/reservada_at y la columna reservada de v_postas_activas.
-- DEFINES: migraciones/0004_quitar_reserva down.
ALTER TABLE postas ADD COLUMN IF NOT EXISTS reservada_por UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE postas ADD COLUMN IF NOT EXISTS reservada_at TIMESTAMPTZ;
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
    (p.reservada_por IS NOT NULL AND p.reservada_at > now() - interval '24 hours') AS reservada,
    p.estilo::TEXT AS estilo,
    p.created_at,
    p.expires_at
FROM postas p
JOIN users u ON u.id = p.author_id
JOIN categorias c ON c.id = p.categoria_id
WHERE p.deleted = FALSE
  AND p.resolved = FALSE
  AND (p.expires_at IS NULL OR p.expires_at > now());
