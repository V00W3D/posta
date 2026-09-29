-- MOD-02: suspensión de cuentas y resolución de reportes (reversible).
-- PISA: agrega columnas nullable (sin backfill, sin pérdida); posta_mensajes.deleted
-- permite ocultar un mensaje y restaurarlo.
ALTER TABLE "users" ADD COLUMN "suspendido_hasta" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "suspension_motivo" text;
--> statement-breakpoint
ALTER TABLE "reportes" ADD COLUMN "resuelto_por" uuid REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "reportes" ADD COLUMN "resuelto_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "reportes" ADD COLUMN "accion" text;
--> statement-breakpoint
ALTER TABLE "posta_mensajes" ADD COLUMN "deleted" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "posta_mensajes" ADD COLUMN "deleted_at" timestamp with time zone;
-- DOWN: ALTER TABLE "posta_mensajes" DROP COLUMN "deleted_at"; ALTER TABLE "posta_mensajes" DROP COLUMN "deleted"; ALTER TABLE "reportes" DROP COLUMN "accion"; ALTER TABLE "reportes" DROP COLUMN "resuelto_at"; ALTER TABLE "reportes" DROP COLUMN "resuelto_por"; ALTER TABLE "users" DROP COLUMN "suspension_motivo"; ALTER TABLE "users" DROP COLUMN "suspendido_hasta";
