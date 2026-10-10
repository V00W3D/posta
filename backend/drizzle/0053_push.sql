-- 0053: suscripciones Web Push (un navegador = una fila, se borra sola si el push service la rechaza).
--> statement-breakpoint
CREATE TABLE "push_suscripciones" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamptz NOT NULL DEFAULT now(),
	UNIQUE("user_id", "endpoint")
);
--> statement-breakpoint
CREATE INDEX "idx_push_subs_user" ON "push_suscripciones" ("user_id");
