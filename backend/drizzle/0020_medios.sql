-- MED-01: tabla de medios subidos (fotos propias). Reversible: DROP TABLE.
CREATE TABLE medios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hash text NOT NULL UNIQUE,
  bytes integer NOT NULL,
  ancho integer NOT NULL,
  alto integer NOT NULL,
  usado_por text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_medios_owner ON medios(owner_id);
