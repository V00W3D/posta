-- PERF-03: prepara owner_tipo/owner_id nullable en user_atributos para grupos (GRUP-01 no existe).
-- Sin romper lo actual: columnas nullable, sin backfill, sin tocar el unique vigente.
ALTER TABLE user_atributos ADD COLUMN IF NOT EXISTS owner_tipo text;
ALTER TABLE user_atributos ADD COLUMN IF NOT EXISTS owner_id uuid;
