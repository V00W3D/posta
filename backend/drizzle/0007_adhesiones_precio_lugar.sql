-- Adhesiones tipificadas por categoría + precio/lugar en postas (0007, solo agrega):
-- posta_adhesiones guarda un verbo por usuario por posta; postas.precio/lugar son texto libre nullable.
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "precio" text;--> statement-breakpoint
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "lugar" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "posta_adhesiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"posta_id" uuid NOT NULL REFERENCES "postas"("id") ON DELETE cascade,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"tipo" text NOT NULL,
	"monto" numeric,
	"created_at" timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT "uq_posta_adhesiones_posta_user_tipo" UNIQUE("posta_id","user_id","tipo")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_posta_adhesiones_posta" ON "posta_adhesiones" ("posta_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_posta_adhesiones_user" ON "posta_adhesiones" ("user_id");
