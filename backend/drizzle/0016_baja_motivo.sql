-- AUTH-12: distingue baja voluntaria (restaurable 30d) de baja por admin (no se restaura sola).
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "baja_motivo" text;
--> statement-breakpoint
-- DOWN: ALTER TABLE "users" DROP COLUMN IF EXISTS "baja_motivo";
