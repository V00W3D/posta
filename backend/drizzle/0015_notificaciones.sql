-- SOC-06: tabla notificaciones (tipos del task, actor, objeto, agrupa_clave, leida_at).
-- PISA: nada (tabla nueva). Reversible: DOWN la elimina.
CREATE TABLE "notificaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"actor_id" uuid,
	"objeto_tipo" text,
	"objeto_id" text,
	"agrupa_clave" text,
	"leida_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notificaciones_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "notificaciones_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action,
	CONSTRAINT "notificaciones_tipo_check" CHECK ("tipo" IN ('seguidor_nuevo','solicitud_seguimiento','solicitud_aceptada','adhesion','mensaje_posta','mensaje_directo','resuelta','invitacion_grupo','solicitud_grupo','moderacion'))
);
--> statement-breakpoint
CREATE INDEX "idx_notif_user_leida_created" ON "notificaciones" USING btree ("user_id","leida_at","created_at");
-- DOWN: DROP TABLE "notificaciones";
