-- Reportes de postas + tipo de cuenta (0008, solo agrega, no pisa nada previo):
-- posta_reportes guarda un reporte por usuario por posta (idempotente por UNIQUE);
-- users.tipo_cuenta distingue persona/empresa para el frontend.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "tipo_cuenta" text NOT NULL DEFAULT 'persona';--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "posta_reportes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"posta_id" uuid NOT NULL REFERENCES "postas"("id") ON DELETE cascade,
	"reporter_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"motivo" text NOT NULL,
	"estado" text NOT NULL DEFAULT 'pendiente',
	"created_at" timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT "uq_posta_reportes_posta_reporter" UNIQUE("posta_id","reporter_id")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_posta_reportes_posta" ON "posta_reportes" ("posta_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_posta_reportes_estado" ON "posta_reportes" ("estado");
