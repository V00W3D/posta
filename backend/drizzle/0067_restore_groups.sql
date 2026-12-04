-- Restaura grupos, membresías y el tipo de cuenta.
-- La 0066 eliminó el módulo; esta migración lo reconstruye con el DDL vigente
-- del 30/10/2026 (respaldo previo: backups/posta-20261030-140210.dump).
-- Idempotente: en una base creada desde cero las tablas ya existen y no hace nada.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "tipo_cuenta" text DEFAULT 'persona' NOT NULL;

CREATE TABLE IF NOT EXISTS "grupos" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"bio" text,
	"foto_url" text,
	"tipo" text DEFAULT 'comunidad' NOT NULL,
	"creado_por" uuid,
	"deleted" boolean DEFAULT false NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"visibilidad" text DEFAULT 'publico' NOT NULL,
	"busqueda" tsvector GENERATED ALWAYS AS (to_tsvector('spanish', "nombre")) STORED,
	CONSTRAINT "grupos_pkey" PRIMARY KEY ("id"),
	CONSTRAINT "uq_grupos_slug" UNIQUE ("slug"),
	CONSTRAINT "grupos_visibilidad_chk" CHECK ("visibilidad" IN ('publico', 'privado'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_grupos_slug_ci" ON "grupos" USING btree (lower("slug"));
CREATE INDEX IF NOT EXISTS "grupos_busqueda_gin" ON "grupos" USING gin ("busqueda");

CREATE TABLE IF NOT EXISTS "grupo_miembros" (
	"id" uuid DEFAULT uuidv7() NOT NULL,
	"grupo_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"rol" text DEFAULT 'miembro' NOT NULL,
	"estado" text DEFAULT 'activo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grupo_miembros_pkey" PRIMARY KEY ("id"),
	CONSTRAINT "ck_grupo_miembros_rol" CHECK ("rol" IN ('owner', 'admin', 'miembro')),
	CONSTRAINT "ck_grupo_miembros_estado" CHECK ("estado" IN ('activo', 'invitado', 'solicitud')),
	CONSTRAINT "grupo_miembros_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE CASCADE,
	CONSTRAINT "grupo_miembros_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_grupo_miembros_grupo_user" ON "grupo_miembros" USING btree ("grupo_id", "user_id");

ALTER TABLE "grupos" DROP CONSTRAINT IF EXISTS "grupos_creado_por_fkey";
ALTER TABLE "grupos" ADD CONSTRAINT "grupos_creado_por_fkey" FOREIGN KEY ("creado_por") REFERENCES "users"("id") ON DELETE SET NULL;

ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "grupo_id" uuid;
CREATE INDEX IF NOT EXISTS "idx_postas_grupo" ON "postas" USING btree ("grupo_id");
ALTER TABLE "postas" DROP CONSTRAINT IF EXISTS "postas_grupo_id_fkey";
ALTER TABLE "postas" ADD CONSTRAINT "postas_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos"("id") ON DELETE SET NULL;
