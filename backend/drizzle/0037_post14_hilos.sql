-- POST-14: hilos anidados — padre opcional del mensaje (misma posta).
-- Solo añade columna nullable + índice; no toca filas existentes (quedan como raíces).
--> statement-breakpoint
ALTER TABLE "mensajes" ADD COLUMN IF NOT EXISTS "parent_id" uuid REFERENCES "mensajes"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_mensajes_parent" ON "mensajes" ("parent_id");
