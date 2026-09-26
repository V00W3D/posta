-- TYPE: Declarative/Data
-- ROLE: Migración 0003 — índices que faltaban sobre columnas de filtrado real.
-- RESPONSIBILITY: Crear índices justificados por patrones de acceso medidos en
--                 código (WHERE/JOIN/ORDER BY existentes), sin cambiar datos.
-- DEFINES: migraciones/0003_indices (up crea 6 índices, down los suelta).
-- NOTA: Todos IF NOT EXISTS / IF EXISTS: idempotente y reversible.
-- Cada índice responde a una query existente (regla 13: selectividad real):
--   idx_postas_author: updates por autor (resolver/reservar/editar/borrar/posicion).
--   idx_postas_feed: feed y detalle (deleted=FALSE, vigentes, ORDER created_at DESC).
--   idx_user_names_user: FK user_names.user_id sin índice (JOIN perfil).
--   idx_users_created: lista admin ORDER BY created_at DESC con filtro deleted.
--   idx_borradores_autor: lecturas de borrador por (id, autor_id).
--   idx_devices_tipo: FK devices.device_type_id sin índice.
CREATE INDEX IF NOT EXISTS idx_postas_author ON postas(author_id);
CREATE INDEX IF NOT EXISTS idx_postas_feed ON postas(created_at DESC) WHERE deleted = FALSE AND resolved = FALSE;
CREATE INDEX IF NOT EXISTS idx_user_names_user ON user_names(user_id);
CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at DESC) WHERE deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_borradores_autor ON posta_borradores(autor_id);
CREATE INDEX IF NOT EXISTS idx_devices_tipo ON devices(device_type_id);
