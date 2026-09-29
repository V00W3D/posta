-- TYPE: Declarative/Data
-- ROLE: Migración 0023 solicitud de mensaje en directos.
-- RESPONSIBILITY: Agregar conversaciones.solicitada_por (reversible).
-- DEFINES: columna solicitada_por; down la quita.
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN IF NOT EXISTS "solicitada_por" uuid REFERENCES "users"("id") ON DELETE CASCADE;
