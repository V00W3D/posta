-- TYPE: Declarative/Data
-- ROLE: Migración 0022 tabla única mensajes + directos.
-- RESPONSIBILITY: Crear mensajes/conversaciones/lecturas/ocultas y absorber posta_mensajes (reversible).
-- DEFINES: mensajes, conversaciones, conversacion_lecturas, conversacion_estado; copia posta_mensajes→mensajes; down restaura.
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mensajes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "contexto_tipo" text NOT NULL DEFAULT 'posta',
  "contexto_id" uuid NOT NULL,
  "author_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "cuerpo" text NOT NULL,
  "editado_at" timestamptz,
  "deleted" boolean NOT NULL DEFAULT false,
  "deleted_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "chk_mensajes_contexto" CHECK ("contexto_tipo" IN ('posta','directo','grupo')),
  CONSTRAINT "chk_mensajes_cuerpo" CHECK (char_length("cuerpo") BETWEEN 1 AND 1000)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_mensajes_ctx_created" ON "mensajes" ("contexto_tipo","contexto_id","created_at","id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "conversaciones" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "a_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "b_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "ultimo_mensaje_at" timestamptz NOT NULL DEFAULT now(),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "chk_conv_orden" CHECK ("a_id" < "b_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_conversaciones_par" ON "conversaciones" ("a_id","b_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "conversacion_lecturas" (
  "conversacion_id" uuid NOT NULL REFERENCES "conversaciones"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "leido_hasta" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("conversacion_id","user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "conversacion_estado" (
  "conversacion_id" uuid NOT NULL REFERENCES "conversaciones"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "silenciada" boolean NOT NULL DEFAULT false,
  "oculta" boolean NOT NULL DEFAULT false,
  PRIMARY KEY ("conversacion_id","user_id")
);
--> statement-breakpoint
INSERT INTO "mensajes" ("id","contexto_tipo","contexto_id","author_id","cuerpo","deleted_at","created_at")
SELECT gen_random_uuid(),'posta',"posta_id","author_id","cuerpo",
  CASE WHEN "deleted" THEN "deleted_at" ELSE NULL END,"created_at"
FROM "posta_mensajes"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
DROP TABLE IF EXISTS "posta_mensajes";
