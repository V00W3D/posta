-- Contadores compartidos sin durability (INFRA-06/D-19): los límites y la
-- idempotencia se reconstruyen solos; no necesitan WAL ni réplica.
ALTER TABLE IF EXISTS "rate_contadores" SET UNLOGGED;
--> statement-breakpoint
ALTER TABLE IF EXISTS "idem_claves" SET UNLOGGED;
