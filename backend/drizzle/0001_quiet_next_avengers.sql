ALTER TABLE "users" ADD COLUMN "terreno_nombre" text;
--> statement-breakpoint
-- Backfill: el terreno hereda el username (decisión del dueño 2026-09-27).
UPDATE "users" SET "terreno_nombre" = "username" WHERE "terreno_nombre" IS NULL;
--> statement-breakpoint
-- Cambio de modelo: se borran las postas del tablón libre viejo (decisión explícita
-- del dueño 2026-09-27: las posiciones globales no significan nada en el modelo de
-- terrenos; pos_x/pos_y se conservan como coords relativas al terreno propio).
DELETE FROM "postas";
