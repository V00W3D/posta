CREATE TABLE "grupos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"bio" text,
	"foto_url" text,
	"tipo" text DEFAULT 'comunidad' NOT NULL,
	"creado_por" uuid REFERENCES "public"."users"("id") ON DELETE set null,
	"deleted" boolean DEFAULT false NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_grupos_slug" UNIQUE ("slug")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_grupos_slug_ci" ON "grupos" USING btree (lower("slug"));
--> statement-breakpoint
CREATE TABLE "grupo_miembros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"grupo_id" uuid NOT NULL REFERENCES "public"."grupos"("id") ON DELETE cascade,
	"user_id" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE cascade,
	"rol" text DEFAULT 'owner' NOT NULL,
	"estado" text DEFAULT 'activo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_grupo_miembros_grupo_user" ON "grupo_miembros" USING btree ("grupo_id","user_id");
--> statement-breakpoint
-- La FK parcelas→users impedía ocupante_id de grupo: se suelta (el tipo lo dice ocupante_tipo).
ALTER TABLE "parcelas" DROP CONSTRAINT IF EXISTS "parcelas_ocupante_id_users_id_fk";
--> statement-breakpoint
-- DOWN: DROP TABLE "grupo_miembros"; DROP TABLE "grupos";
