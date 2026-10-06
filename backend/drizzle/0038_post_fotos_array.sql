-- POST-22 (galería): varias fotos por posta. Se agrega `fotos text[]`
-- con backfill desde la ex columna `foto` (pasa a posición 0) y luego se
-- dropea `foto`. Tope de 6 fotos: se valida en contrato, no en CHECK.
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "fotos" text[] NOT NULL DEFAULT '{}';
--> statement-breakpoint
UPDATE "postas" SET "fotos" = ARRAY["foto"] WHERE "foto" IS NOT NULL AND "foto" <> '';
--> statement-breakpoint
ALTER TABLE "postas" DROP COLUMN IF EXISTS "foto";
