-- SOC-01: tabla única vinculos (sigue|cercano|bloqueo|silencio; pendiente|aceptado).
-- PISA: nada (tabla nueva). Reversible: DOWN la elimina.
CREATE TABLE "vinculos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"origen_id" uuid NOT NULL,
	"destino_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"estado" text NOT NULL DEFAULT 'aceptado',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vinculos_origen_id_users_id_fk" FOREIGN KEY ("origen_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "vinculos_destino_id_users_id_fk" FOREIGN KEY ("destino_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "vinculos_no_autoseguimiento" CHECK ("origen_id" <> "destino_id"),
	CONSTRAINT "vinculos_tipo_check" CHECK ("tipo" IN ('sigue','cercano','bloqueo','silencio')),
	CONSTRAINT "vinculos_estado_check" CHECK ("estado" IN ('pendiente','aceptado'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_vinculos_origen_destino_tipo" ON "vinculos" USING btree ("origen_id","destino_id","tipo");
--> statement-breakpoint
CREATE INDEX "idx_vinculos_destino_tipo_estado" ON "vinculos" USING btree ("destino_id","tipo","estado");
-- DOWN: DROP TABLE "vinculos";
