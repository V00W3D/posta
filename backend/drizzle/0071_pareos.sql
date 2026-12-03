-- TYPE: Declarative/Data
-- ROLE: Migración 0071 emparejamiento por QR.
-- RESPONSIBILITY: Crear la tabla de pedidos de entrada por código escaneado (uno por navegador, 3 minutos, un solo uso).
-- DEFINES: tabla pareos; down: eliminarla.
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pareos" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"codigo" text NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"persona_id" uuid,
	"ip" text,
	"agente" text,
	"expira_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pareos_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
ALTER TABLE "pareos" ADD CONSTRAINT "pareos_persona_id_users_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
