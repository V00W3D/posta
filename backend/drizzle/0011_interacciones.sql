-- FUND-08: tabla única posta_interacciones (guardado | adhesion:<tipo> | reaccion:<tipo>).
-- Copia guardados+adhesiones y elimina las viejas. DESTRUCTIVA: leer qué pisa antes de correrla.
-- PISA: posta_guardados y posta_adhesiones (se eliminan; su contenido vive en posta_interacciones).
-- Los tipos de adhesión se copian con prefijo adhesion:; los guardados como guardado.
-- Si falla a mitad del copiado, las tablas viejas siguen intactas (los DROP van al final).
CREATE TABLE "posta_interacciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"posta_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"monto" numeric,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posta_interacciones_posta_id_postas_id_fk" FOREIGN KEY ("posta_id") REFERENCES "public"."postas"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "posta_interacciones_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_posta_interacciones_posta_user_tipo" ON "posta_interacciones" USING btree ("posta_id","user_id","tipo");
--> statement-breakpoint
INSERT INTO "posta_interacciones" ("id", "posta_id", "user_id", "tipo", "monto", "created_at")
	SELECT gen_random_uuid(), "posta_id", "user_id", 'guardado', NULL, "created_at" FROM "posta_guardados"
	ON CONFLICT ("posta_id", "user_id", "tipo") DO NOTHING;
--> statement-breakpoint
INSERT INTO "posta_interacciones" ("id", "posta_id", "user_id", "tipo", "monto", "created_at")
	SELECT gen_random_uuid(), "posta_id", "user_id", 'adhesion:' || "tipo", "monto", "created_at" FROM "posta_adhesiones"
	ON CONFLICT ("posta_id", "user_id", "tipo") DO NOTHING;
--> statement-breakpoint
DROP TABLE "posta_guardados";
--> statement-breakpoint
DROP TABLE "posta_adhesiones";
-- DOWN: recrea posta_guardados y posta_adhesiones desde posta_interacciones y elimina la tabla única.
-- DOWN: CREATE TABLE "posta_guardados" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "user_id" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE cascade, "posta_id" uuid NOT NULL REFERENCES "public"."postas"("id") ON DELETE cascade, "created_at" timestamp with time zone DEFAULT now() NOT NULL); CREATE UNIQUE INDEX "uq_posta_guardados_user_posta" ON "posta_guardados" USING btree ("user_id","posta_id");
-- DOWN: CREATE TABLE "posta_adhesiones" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "posta_id" uuid NOT NULL REFERENCES "public"."postas"("id") ON DELETE cascade, "user_id" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE cascade, "tipo" text NOT NULL, "monto" numeric, "created_at" timestamp with time zone DEFAULT now() NOT NULL); CREATE UNIQUE INDEX "uq_posta_adhesiones_posta_user_tipo" ON "posta_adhesiones" USING btree ("posta_id","user_id","tipo");
-- DOWN: INSERT INTO "posta_guardados" ("id","user_id","posta_id","created_at") SELECT gen_random_uuid(),"user_id","posta_id","created_at" FROM "posta_interacciones" WHERE "tipo" = 'guardado';
-- DOWN: INSERT INTO "posta_adhesiones" ("id","posta_id","user_id","tipo","monto","created_at") SELECT gen_random_uuid(),"posta_id","user_id",substring("tipo" from 10),"monto","created_at" FROM "posta_interacciones" WHERE "tipo" LIKE 'adhesion:%';
-- DOWN: DROP TABLE "posta_interacciones";
