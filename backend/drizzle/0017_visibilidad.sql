-- PRIV-01: columnas de visibilidad (reversible, todo lo existente queda público).
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "visibilidad" text NOT NULL DEFAULT 'publica';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "visibilidad" text NOT NULL DEFAULT 'publico';
ALTER TABLE "grupos" ADD COLUMN IF NOT EXISTS "visibilidad" text NOT NULL DEFAULT 'publico';
--> statement-breakpoint
-- DOWN: ALTER TABLE "postas" DROP COLUMN IF EXISTS "visibilidad"; ALTER TABLE "users" DROP COLUMN IF EXISTS "visibilidad"; ALTER TABLE "grupos" DROP COLUMN IF EXISTS "visibilidad";
