-- TYPE: Declarative/Data
-- ROLE: Reversión de la migración 0003.
-- RESPONSIBILITY: Soltar los 6 índices creados en el up, en cualquier orden.
-- DEFINES: migraciones/0003_indices down.
DROP INDEX IF EXISTS idx_postas_author;
DROP INDEX IF EXISTS idx_postas_feed;
DROP INDEX IF EXISTS idx_user_names_user;
DROP INDEX IF EXISTS idx_users_created;
DROP INDEX IF EXISTS idx_borradores_autor;
DROP INDEX IF EXISTS idx_devices_tipo;
