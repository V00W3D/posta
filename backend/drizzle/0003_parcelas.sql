CREATE TABLE "parcelas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"x" integer NOT NULL,
	"y" integer NOT NULL,
	"ocupante_tipo" text DEFAULT 'usuario' NOT NULL,
	"ocupante_id" uuid,
	"estado" text DEFAULT 'ocupada' NOT NULL,
	"asignada_at" timestamp with time zone DEFAULT now() NOT NULL,
	"liberada_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "user_atributos" ADD COLUMN IF NOT EXISTS "owner_tipo" text;--> statement-breakpoint
ALTER TABLE "user_atributos" ADD COLUMN IF NOT EXISTS "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "parcelas" ADD CONSTRAINT "parcelas_ocupante_id_users_id_fk" FOREIGN KEY ("ocupante_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_parcelas_xy" ON "parcelas" USING btree ("x","y");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_parcelas_ocupante" ON "parcelas" USING btree ("ocupante_tipo","ocupante_id");--> statement-breakpoint
CREATE INDEX "idx_parcelas_xy" ON "parcelas" USING btree ("x","y");--> statement-breakpoint
CREATE INDEX "idx_parcelas_estado" ON "parcelas" USING btree ("estado");--> statement-breakpoint
-- Backfill idempotente = plotDe actual: cada usuario no borrado recibe el slot
-- de su índice por (created_at, username) con 32 columnas; nadie cambia de lugar.
INSERT INTO "parcelas" ("x", "y", "ocupante_tipo", "ocupante_id", "estado")
SELECT (rn % 32), ((rn / 32)::int), 'usuario', id, 'ocupada'
FROM (SELECT "id", (ROW_NUMBER() OVER (ORDER BY "created_at" ASC, "username" ASC) - 1) AS rn FROM "users" WHERE "deleted" = false) s
WHERE NOT EXISTS (SELECT 1 FROM "parcelas" p WHERE p."ocupante_tipo" = 'usuario' AND p."ocupante_id" = s."id")
ON CONFLICT ("x", "y") DO NOTHING;--> statement-breakpoint
DELETE FROM "parcelas" a USING "parcelas" b WHERE a."id" > b."id" AND a."ocupante_tipo" = b."ocupante_tipo" AND a."ocupante_id" IS NOT NULL AND a."ocupante_id" = b."ocupante_id";