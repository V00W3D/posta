-- 0054: audio del micrófono en mensajes directos (URL de /medios/; NULL = solo texto).
--> statement-breakpoint
ALTER TABLE "mensajes" ADD COLUMN "media_url" text;
