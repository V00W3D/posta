-- Las cajas del mapa son perfiles sin nombre (decisión del dueño 2026-09-28):
-- se elimina la columna terreno_nombre sin tocar el resto de users.
ALTER TABLE "users" DROP COLUMN IF EXISTS "terreno_nombre";--> statement-breakpoint
