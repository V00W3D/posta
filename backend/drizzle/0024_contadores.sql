-- TYPE: Declarative/Data
-- ROLE: Migración 0024 almacén compartido de contadores (INFRA-03).
-- RESPONSIBILITY: Crear rate_contadores e idem_claves (reversible).
-- DEFINES: tablas rate_contadores/idem_claves; down las quita.
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rate_contadores" (
	"nombre" text NOT NULL,
	"clave" text NOT NULL,
	"n" integer NOT NULL DEFAULT 1,
	"inicio_ms" bigint NOT NULL,
	CONSTRAINT "pk_rate_contadores" PRIMARY KEY ("nombre", "clave")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "idem_claves" (
	"user_id" text NOT NULL,
	"key" text NOT NULL,
	"cuerpo" text NOT NULL,
	"location" text,
	"status" integer NOT NULL,
	"creada_ms" bigint NOT NULL,
	CONSTRAINT "pk_idem_claves" PRIMARY KEY ("user_id", "key")
);
