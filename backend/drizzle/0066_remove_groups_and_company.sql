-- Elimina grupos, membresías y cuentas de empresa.
-- Respaldo previo: backups/posta-20261030-140210.dump
DELETE FROM "reportes" WHERE "objeto_tipo" = 'grupo';
DELETE FROM "mensajes" WHERE "contexto_tipo" = 'grupo';
DELETE FROM "postas" WHERE "visibilidad" = 'grupo' OR "grupo_id" IS NOT NULL;
ALTER TABLE "postas" DROP COLUMN IF EXISTS "grupo_id";
DROP TABLE IF EXISTS "grupo_miembros";
DROP TABLE IF EXISTS "grupos";
ALTER TABLE "users" DROP COLUMN IF EXISTS "tipo_cuenta";
