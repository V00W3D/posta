-- TYPE: Declarative/Data
-- ROLE: Migración 0029 checks de visibilidad (PRIV-01).
-- RESPONSIBILITY: Restringir users/grupos/postas.visibilidad a los valores de la card; normaliza previos.
-- DEFINES: CHECK users_visibilidad_chk, grupos_visibilidad_chk, postas_visibilidad_chk; down: DROP CONSTRAINT.
--> statement-breakpoint
UPDATE "users" SET "visibilidad" = 'publico' WHERE "visibilidad" NOT IN ('publico','seguidores','privado');
--> statement-breakpoint
UPDATE "grupos" SET "visibilidad" = 'publico' WHERE "visibilidad" NOT IN ('publico','privado');
--> statement-breakpoint
UPDATE "postas" SET "visibilidad" = 'publica' WHERE "visibilidad" NOT IN ('publica','seguidores','cercanos','grupo','solo_yo');
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_visibilidad_chk') THEN
    ALTER TABLE "users" ADD CONSTRAINT "users_visibilidad_chk" CHECK ("visibilidad" IN ('publico','seguidores','privado'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'grupos_visibilidad_chk') THEN
    ALTER TABLE "grupos" ADD CONSTRAINT "grupos_visibilidad_chk" CHECK ("visibilidad" IN ('publico','privado'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postas_visibilidad_chk') THEN
    ALTER TABLE "postas" ADD CONSTRAINT "postas_visibilidad_chk" CHECK ("visibilidad" IN ('publica','seguidores','cercanos','grupo','solo_yo'));
  END IF;
END $$;
--> statement-breakpoint
-- DOWN: ALTER TABLE "postas" DROP CONSTRAINT IF EXISTS "postas_visibilidad_chk"; ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_visibilidad_chk"; ALTER TABLE "grupos" DROP CONSTRAINT IF EXISTS "grupos_visibilidad_chk";
