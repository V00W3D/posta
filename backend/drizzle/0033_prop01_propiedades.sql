-- PROP-01 (rework islas+propiedades): cada post lleva 1 a 3 propiedades en
-- lugar de una categoría. Backfill desde el slug; la columna categoria_id se
-- retira en una migración posterior cuando ningún código la lea.
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "propiedades" text[];
--> statement-breakpoint
UPDATE "postas" SET "propiedades" = CASE
	WHEN "categoria_id" IN (SELECT "id" FROM "categorias" WHERE "slug" IN ('venta_oferta', 'servicio')) THEN ARRAY['mercado']
	WHEN "categoria_id" IN (SELECT "id" FROM "categorias" WHERE "slug" IN ('objetos_perdidos', 'ayuda_mutua')) THEN ARRAY['ayuda']
	ELSE ARRAY['aviso']
END
WHERE "propiedades" IS NULL;
--> statement-breakpoint
ALTER TABLE "postas" ALTER COLUMN "propiedades" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "postas" ADD CONSTRAINT "postas_propiedades_check" CHECK (array_length("propiedades", 1) BETWEEN 1 AND 3);
