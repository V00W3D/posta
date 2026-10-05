-- MAPA-12 (reversión): quitar el mapa completo. Dropea las tablas de
-- parcelas/ciudad_seq (0003/0004) y las columnas isla_x/isla_y + índices en
-- users y grupos (0034). En dev no hay datos que importen.
DROP TABLE IF EXISTS "parcelas";
--> statement-breakpoint
DROP TABLE IF EXISTS "ciudad_seq";
--> statement-breakpoint
DROP INDEX IF EXISTS "uq_users_isla_xy";
--> statement-breakpoint
DROP INDEX IF EXISTS "uq_grupos_isla_xy";
--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "isla_x";
--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "isla_y";
--> statement-breakpoint
ALTER TABLE "grupos" DROP COLUMN IF EXISTS "isla_x";
--> statement-breakpoint
ALTER TABLE "grupos" DROP COLUMN IF EXISTS "isla_y";
