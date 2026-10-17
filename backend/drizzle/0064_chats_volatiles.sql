-- TYPE: Declarative/Data
-- ROLE: Migración 0064 chats volátiles (VOL-01/02/03).
-- RESPONSIBILITY: tipo+posta_id+estado de cierre en conversaciones; unicidad por índices parciales (par solo-Null, par+posta). Sin tocar filas (todo default normal/abierto).
-- DEFINES: columnas tipo/posta_id/estado/resultado/intento/voto_a/voto_b/puede_cerrar/cerrada_at; uq_conversaciones_par parcial; uq_conversaciones_proposito.
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "tipo" text DEFAULT 'normal' NOT NULL;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "posta_id" uuid;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "estado" text DEFAULT 'abierto' NOT NULL;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "resultado" text;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "intento" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "voto_a" boolean;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "voto_b" boolean;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "puede_cerrar" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD COLUMN "cerrada_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "conversaciones" ADD CONSTRAINT "conversaciones_posta_id_postas_id_fk" FOREIGN KEY ("posta_id") REFERENCES "postas"("id") ON DELETE CASCADE;
--> statement-breakpoint
DROP INDEX IF EXISTS "uq_conversaciones_par";
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_conversaciones_par" ON "conversaciones" USING btree ("a_id","b_id") WHERE "posta_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_conversaciones_proposito" ON "conversaciones" USING btree ("a_id","b_id","posta_id") WHERE "posta_id" IS NOT NULL;
