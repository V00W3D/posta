-- TYPE: Declarative/Data
-- ROLE: Reversión de la migración base de Posta.
-- RESPONSIBILITY: Desarmar vistas, tablas y funciones en orden inverso a 0001_base.up.sql.
-- DEFINES: migraciones/0001_base.down (solo vía `cargo run --bin migrar -- down 1`).
-- NOTA: Borra datos de todas las tablas del dominio. Usar solo en desarrollo o
--       con respaldo. En una base con datos que importen, ni se te ocurra.

-- Vistas (primero, que dependen de las tablas).
DROP VIEW IF EXISTS v_postas_activas CASCADE;
DROP VIEW IF EXISTS v_user_devices CASCADE;
DROP VIEW IF EXISTS v_sessions_active CASCADE;
DROP VIEW IF EXISTS v_users_full CASCADE;

-- Triggers y funciones de automatización.
DROP TRIGGER IF EXISTS trg_sessions_rotate ON sessions;
DROP TRIGGER IF EXISTS trg_users_default_role ON users;
DROP TRIGGER IF EXISTS trg_postas_deleted ON postas;
DROP TRIGGER IF EXISTS trg_users_deleted ON users;
DROP TRIGGER IF EXISTS trg_posta_borradores_updated ON posta_borradores;
DROP TRIGGER IF EXISTS trg_postas_updated ON postas;
DROP TRIGGER IF EXISTS trg_users_updated ON users;
DROP FUNCTION IF EXISTS fn_rotate_session() CASCADE;
DROP FUNCTION IF EXISTS fn_default_role() CASCADE;
DROP FUNCTION IF EXISTS fn_sync_deleted() CASCADE;
DROP FUNCTION IF EXISTS fn_set_updated_at() CASCADE;

-- Dominio agente / borradores.
DROP TABLE IF EXISTS posta_borrador_mensajes CASCADE;
DROP TABLE IF EXISTS posta_borradores CASCADE;

-- Dominio principal: postas y contenidos.
DROP TABLE IF EXISTS plantillas CASCADE;
DROP TABLE IF EXISTS posta_mensajes CASCADE;
DROP TABLE IF EXISTS posta_items CASCADE;
DROP TABLE IF EXISTS postas CASCADE;

-- Tokens temporales, sesiones y dispositivos.
DROP TABLE IF EXISTS user_tokens CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS devices CASCADE;

-- Usuarios y catálogos base.
DROP TABLE IF EXISTS user_names CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS zones CASCADE;
DROP TABLE IF EXISTS categorias CASCADE;
DROP TABLE IF EXISTS device_types CASCADE;
DROP TABLE IF EXISTS sexes CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
