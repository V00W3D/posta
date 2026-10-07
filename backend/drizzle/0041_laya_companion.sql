-- Laya compañero (IA-05): cada conversación puede silenciarla; default prendida.
ALTER TABLE "conversaciones" ADD COLUMN IF NOT EXISTS "laya_on" boolean NOT NULL DEFAULT true;
