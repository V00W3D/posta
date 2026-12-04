-- TYPE: Declarative/Data
-- ROLE: Migración 0072 canal general.
-- RESPONSIBILITY: Habilitar el canal `general` (charla suelta) en postas.canal, sin tocar las filas existentes.
-- DEFINES: check de canal con global, general, mercado, eventos, ayuda, alertas y sistema; down: el set anterior.
--> statement-breakpoint
ALTER TABLE "postas" DROP CONSTRAINT IF EXISTS "postas_canal_chk";
--> statement-breakpoint
ALTER TABLE "postas"
	ADD CONSTRAINT "postas_canal_chk"
	CHECK ("canal" = ANY (ARRAY['global'::text, 'general'::text, 'mercado'::text, 'eventos'::text, 'ayuda'::text, 'alertas'::text, 'sistema'::text]));
--> statement-breakpoint
-- DOWN: volver al set sin 'general'.
