-- FUND-01: tabla única tokens (sesión, verificación y recuperación).
-- Crea tokens y elimina sessions, refresh_tokens, user_tokens, devices y device_types.
-- DESTRUCTIVA: las sesiones vigentes se pierden (todos vuelven a loguearse); aceptado por el dueño.
-- Decisión devices/device_types: se eliminan — ip y user_agent ya viven en tokens y no hay
-- endpoint que liste dispositivos (AUTH-10 lo resuelve agrupando tokens por family_id).
-- DOWN (reversible hacia adelante, correr a mano si hace falta):
--   DROP TABLE IF EXISTS "tokens";
--   (las tablas viejas no se restauran con datos: las sesiones se pierden igual).
CREATE TABLE "tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"token_hash" text NOT NULL,
	"family_id" uuid,
	"persistente" boolean DEFAULT false NOT NULL,
	"payload" text,
	"intentos" smallint DEFAULT 0 NOT NULL,
	"ip" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "tokens" ADD CONSTRAINT "tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "idx_tokens_user_kind" ON "tokens" USING btree ("user_id","kind");
--> statement-breakpoint
CREATE INDEX "idx_tokens_family" ON "tokens" USING btree ("family_id");
--> statement-breakpoint
DROP TABLE IF EXISTS "sessions";
--> statement-breakpoint
DROP TABLE IF EXISTS "refresh_tokens";
--> statement-breakpoint
DROP TABLE IF EXISTS "user_tokens";
--> statement-breakpoint
DROP TABLE IF EXISTS "devices";
--> statement-breakpoint
DROP TABLE IF EXISTS "device_types";
