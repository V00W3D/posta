-- Migración 0002: refresh tokens con rotación por familia.
-- Access (sessions) pasa a 15 minutos; el refresh vive 30 días en tabla propia.
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE CHECK (char_length(token_hash) = 64),
    familia     UUID NOT NULL,
    emitido_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expira_at   TIMESTAMPTZ NOT NULL,
    usado_at    TIMESTAMPTZ,
    revocado_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_refresh_familia ON refresh_tokens(familia);
