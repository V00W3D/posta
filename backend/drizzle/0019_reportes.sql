-- MOD-01: tabla única reportes que absorbe posta_reportes (reversible).
-- PISA: nada (tabla nueva; posta_reportes se conserva para el endpoint viejo).
CREATE TABLE "reportes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"objeto_tipo" text NOT NULL,
	"objeto_id" uuid NOT NULL,
	"reporter_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"detalle" text,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reportes_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "reportes_objeto_tipo_check" CHECK ("objeto_tipo" IN ('posta','perfil','grupo','mensaje')),
	CONSTRAINT "reportes_motivo_check" CHECK ("motivo" IN ('spam','estafa','acoso','contenido_sexual','violencia','datos_personales','otro')),
	CONSTRAINT "reportes_estado_check" CHECK ("estado" IN ('pendiente','revisado','descartado'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_reportes_objeto_reporter" ON "reportes" USING btree ("objeto_tipo","objeto_id","reporter_id");
--> statement-breakpoint
CREATE INDEX "idx_reportes_objeto" ON "reportes" USING btree ("objeto_tipo","objeto_id");
--> statement-breakpoint
-- Backfill idempotente: cada fila de posta_reportes pasa como objeto_tipo='posta'.
-- El motivo viejo era texto libre: si coincide con el enum se conserva, si no va a
-- 'otro' con el texto original en detalle (sin perder información).
INSERT INTO "reportes" ("objeto_tipo","objeto_id","reporter_id","motivo","detalle","estado","created_at")
SELECT 'posta', "posta_id", "reporter_id",
	CASE WHEN "motivo" IN ('spam','estafa','acoso','contenido_sexual','violencia','datos_personales','otro') THEN "motivo" ELSE 'otro' END,
	CASE WHEN "motivo" IN ('spam','estafa','acoso','contenido_sexual','violencia','datos_personales','otro') THEN NULL ELSE LEFT("motivo", 200) END,
	"estado", "created_at"
FROM "posta_reportes"
WHERE NOT EXISTS (SELECT 1 FROM "reportes" r WHERE r."objeto_tipo" = 'posta' AND r."objeto_id" = "posta_reportes"."posta_id" AND r."reporter_id" = "posta_reportes"."reporter_id")
ON CONFLICT ("objeto_tipo","objeto_id","reporter_id") DO NOTHING;
-- DOWN: DROP TABLE "reportes";
