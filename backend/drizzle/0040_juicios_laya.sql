-- Juicios de Laya (IA-03/IA-04): el juez opina, el código solo guarda y muestra.
-- Tipos: veredicto|consenso|resumen|emparejamiento|silencio (posts),
-- operacion|alerta|reputacion (chats). Sin reglas de contenido en SQL.
CREATE TABLE IF NOT EXISTS "post_juicios" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"posta_id" uuid NOT NULL REFERENCES "postas"("id") ON DELETE CASCADE,
	"tipo" text NOT NULL,
	"contenido" jsonb NOT NULL DEFAULT '{}'::jsonb,
	"confianza" double precision NOT NULL DEFAULT 0,
	"juez" text NOT NULL DEFAULT 'stub',
	"created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_post_juicios_posta" ON "post_juicios" ("posta_id", "created_at" DESC);
--> statement-breakpoint
-- Veredicto cacheado por post (una fila; lo lee el feed).
CREATE TABLE IF NOT EXISTS "post_veredictos" (
	"posta_id" uuid PRIMARY KEY REFERENCES "postas"("id") ON DELETE CASCADE,
	"tipo" text NOT NULL DEFAULT 'silencio',
	"ganador" text,
	"porcentaje" double precision,
	"votos" integer NOT NULL DEFAULT 0,
	"contenido" jsonb NOT NULL DEFAULT '{}'::jsonb,
	"actualizado_en" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
-- Juicios sobre chats (misma tabla mensajes, contexto directo/grupo).
CREATE TABLE IF NOT EXISTS "chat_juicios" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"contexto_tipo" text NOT NULL,
	"contexto_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"severidad" text NOT NULL DEFAULT 'info',
	"contenido" jsonb NOT NULL DEFAULT '{}'::jsonb,
	"juez" text NOT NULL DEFAULT 'stub',
	"created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_chat_juicios_ctx" ON "chat_juicios" ("contexto_tipo", "contexto_id", "created_at" DESC);
--> statement-breakpoint
-- Reputación como proyección (se recalcula; nadie la edita a mano).
CREATE TABLE IF NOT EXISTS "usuario_reputacion" (
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"rubro" text NOT NULL DEFAULT 'general',
	"bien" integer NOT NULL DEFAULT 0,
	"mal" integer NOT NULL DEFAULT 0,
	"sin_concrecion" integer NOT NULL DEFAULT 0,
	"actualizado_en" timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT "uq_usuario_reputacion_user_rubro" UNIQUE ("user_id", "rubro")
);
