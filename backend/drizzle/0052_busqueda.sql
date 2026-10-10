-- 0052: búsqueda full-text en español (stemming + ranking por relevancia).
-- Cero dependencias: usa el diccionario spanish incluido en PostgreSQL.
--> statement-breakpoint
CREATE OR REPLACE FUNCTION texto_posta(doc jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
	SELECT coalesce(string_agg(
		CASE b->>'type'
			WHEN 'heading' THEN b #>> '{data,text}'
			WHEN 'text' THEN (
				SELECT coalesce(string_agg(s->>'text', ' '), '')
				FROM jsonb_array_elements(coalesce(b #> '{data,spans}', '[]'::jsonb)) AS s
			)
			ELSE ''
		END, ' '), '')
	FROM jsonb_array_elements(coalesce(doc, '[]'::jsonb)) AS b;
$$;
--> statement-breakpoint
ALTER TABLE "postas" ADD COLUMN "busqueda" tsvector
	GENERATED ALWAYS AS (to_tsvector('spanish', texto_posta("doc"))) STORED;
--> statement-breakpoint
CREATE INDEX "postas_busqueda_gin" ON "postas" USING gin ("busqueda");
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "busqueda" tsvector
	GENERATED ALWAYS AS (to_tsvector('spanish', "username" || ' ' || coalesce("bio", ''))) STORED;
--> statement-breakpoint
CREATE INDEX "users_busqueda_gin" ON "users" USING gin ("busqueda");
--> statement-breakpoint
ALTER TABLE "grupos" ADD COLUMN "busqueda" tsvector
	GENERATED ALWAYS AS (to_tsvector('spanish', "nombre")) STORED;
--> statement-breakpoint
CREATE INDEX "grupos_busqueda_gin" ON "grupos" USING gin ("busqueda");
