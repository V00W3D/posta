-- Vistas del detalle + guardados (0006, solo agrega, no pisa nada previo):
-- postas.vistas cuenta cada GET /postas/:id; posta_guardados guarda favoritos por usuario.
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "vistas" integer NOT NULL DEFAULT 0;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "posta_guardados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"posta_id" uuid NOT NULL REFERENCES "postas"("id") ON DELETE cascade,
	"created_at" timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT "uq_posta_guardados_user_posta" UNIQUE("user_id","posta_id")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_posta_guardados_posta" ON "posta_guardados" ("posta_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_posta_guardados_user" ON "posta_guardados" ("user_id");
