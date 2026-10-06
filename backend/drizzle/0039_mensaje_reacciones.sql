-- Reacciones a comentarios (únicas por mensaje+usuario+emoji).
CREATE TABLE IF NOT EXISTS "mensaje_reacciones" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"mensaje_id" uuid NOT NULL REFERENCES "mensajes"("id") ON DELETE CASCADE,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"emoji" text NOT NULL,
	"created_at" timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT "uq_mensaje_reacciones_mensaje_user_emoji" UNIQUE ("mensaje_id", "user_id", "emoji")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_mensaje_reacciones_mensaje" ON "mensaje_reacciones" ("mensaje_id");
