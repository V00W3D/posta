-- POST-03: el tablero con posiciones se dio de baja; pos_x/pos_y no se usan.
-- La vista v_postas_activas es legado fuera de drizzle (el código no la usa):
-- se elimina junto con las columnas que proyectaba.
DROP VIEW IF EXISTS "v_postas_activas";
--> statement-breakpoint
ALTER TABLE "postas" DROP COLUMN IF EXISTS "pos_x";
--> statement-breakpoint
ALTER TABLE "postas" DROP COLUMN IF EXISTS "pos_y";
--> statement-breakpoint
-- DOWN: ALTER TABLE "postas" ADD COLUMN "pos_x" double precision; ALTER TABLE "postas" ADD COLUMN "pos_y" double precision;
