-- TYPE: Declarative/Data
-- ROLE: Migración 0073 motivo flood.
-- RESPONSIBILITY: Habilitar `flood` (repite lo mismo hasta tapar el muro) junto a `spam` en reportes.motivo.
-- DEFINES: check de motivo con spam, flood y el resto; down: el set anterior.
--> statement-breakpoint
ALTER TABLE "reportes" DROP CONSTRAINT IF EXISTS "reportes_motivo_check";
--> statement-breakpoint
ALTER TABLE "reportes"
	ADD CONSTRAINT "reportes_motivo_check"
	CHECK ("motivo" = ANY (ARRAY['spam'::text, 'flood'::text, 'estafa'::text, 'acoso'::text, 'contenido_sexual'::text, 'violencia'::text, 'datos_personales'::text, 'otro'::text]));
--> statement-breakpoint
-- DOWN: quitar 'flood' del check.
