-- flex_price + disponible en postas (0009, solo agrega, no pisa nada previo):
-- flex_price dice si el precio es charlable (lo declara el vendedor);
-- disponible dice si sigue disponible (se confirma en el chat, sin botón Ofrecer).
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "flex_price" boolean NOT NULL DEFAULT false;--> statement-breakpoint
ALTER TABLE "postas" ADD COLUMN IF NOT EXISTS "disponible" boolean NOT NULL DEFAULT true;
