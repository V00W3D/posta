-- TYPE: Declarative/Data
-- ROLE: Migración 0027 unicidad de tokens por (kind, hash) + índice de vencimiento (FUND-01).
-- RESPONSIBILITY: Pasar el único de token_hash al compuesto (kind, token_hash) y agregar idx en expires_at (reversible).
-- DEFINES: uq_tokens_kind_hash, idx_tokens_expires; down: DROP ambos índices y re-crear UNIQUE(token_hash).
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_tokens_kind_hash" ON "tokens" USING btree ("kind","token_hash");
--> statement-breakpoint
ALTER TABLE "tokens" DROP CONSTRAINT IF EXISTS "tokens_token_hash_unique";
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_tokens_expires" ON "tokens" USING btree ("expires_at");
