-- PROP-10: un post puede llevar las 4 propiedades; ensancha el CHECK de 1-3 a 1-4.
ALTER TABLE "postas" DROP CONSTRAINT IF EXISTS "postas_propiedades_check";
--> statement-breakpoint
ALTER TABLE "postas" ADD CONSTRAINT "postas_propiedades_check" CHECK (array_length("propiedades", 1) BETWEEN 1 AND 4);
