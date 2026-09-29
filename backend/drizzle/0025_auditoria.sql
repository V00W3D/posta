-- TYPE: Declarative/Data
-- ROLE: Migración 0025 tabla auditoria de acciones admin (MOD-03).
-- RESPONSIBILITY: Crear auditoria solo-inserción (reversible).
-- DEFINES: tabla auditoria + índices; down la quita.
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
	"accion" text NOT NULL,
	"objeto_tipo" text,
	"objeto_id" text,
	"detalle" jsonb,
	"ip" text,
	"created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_auditoria_accion_created" ON "auditoria" ("accion", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_auditoria_actor_created" ON "auditoria" ("actor_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_auditoria_created" ON "auditoria" ("created_at");
