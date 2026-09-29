ALTER TABLE "postas" ADD COLUMN "grupo_id" uuid REFERENCES "public"."grupos"("id") ON DELETE set null;
--> statement-breakpoint
CREATE INDEX "idx_postas_grupo" ON "postas" USING btree ("grupo_id");
--> statement-breakpoint
-- DOWN: DROP INDEX "idx_postas_grupo"; ALTER TABLE "postas" DROP COLUMN "grupo_id";
