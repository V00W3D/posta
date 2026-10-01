-- TYPE: Declarative/Data
-- ROLE: Migración 0028 huella de body en idem_claves (FUND-06).
-- RESPONSIBILITY: Agregar columna huella (nullable; NULL = key vieja sin huella, se reusa sin comparar).
-- DEFINES: columna idem_claves.huella; down: DROP COLUMN.
--> statement-breakpoint
ALTER TABLE "idem_claves" ADD COLUMN IF NOT EXISTS "huella" text;
