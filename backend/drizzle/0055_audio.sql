-- 0055: el cuerpo puede ir vacío si el mensaje trae audio (SOC-13).
--> statement-breakpoint
ALTER TABLE "mensajes" DROP CONSTRAINT "chk_mensajes_cuerpo";
--> statement-breakpoint
ALTER TABLE "mensajes" ADD CONSTRAINT "chk_mensajes_cuerpo" CHECK (char_length("cuerpo") BETWEEN 0 AND 1000 AND (char_length("cuerpo") >= 1 OR "media_url" IS NOT NULL));
