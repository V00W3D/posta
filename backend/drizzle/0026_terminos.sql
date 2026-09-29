-- TYPE: Declarative/Data
-- ROLE: Migración 0026 consentimiento legal versionado (LEG-01).
-- RESPONSIBILITY: Agregar terminos_version + terminos_at a users (reversible).
-- DEFINES: columnas terminos_version/terminos_at; down las quita.
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "terminos_version" text;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "terminos_at" timestamptz;
