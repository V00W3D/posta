CREATE TABLE "ciudad_seq" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"proximo" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
-- Semilla: el contador arranca después del mayor x usado en la fila y=0
-- (backfill 0003 + altas con escaneo previo); idempotente por PK.
INSERT INTO "ciudad_seq" ("id", "proximo")
SELECT 1, COALESCE((SELECT MAX("x") + 1 FROM "parcelas" WHERE "y" = 0), 0)
ON CONFLICT ("id") DO NOTHING;
