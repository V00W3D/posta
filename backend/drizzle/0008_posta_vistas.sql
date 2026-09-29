CREATE TABLE posta_vistas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  posta_id UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
  visitante TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_posta_vistas_posta_visitante UNIQUE (posta_id, visitante)
);
CREATE INDEX idx_posta_vistas_posta_created ON posta_vistas (posta_id, created_at);
