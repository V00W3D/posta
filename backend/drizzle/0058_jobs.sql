-- R1: cola durable de trabajos (etiquetado async con reintento y backoff).
CREATE TABLE jobs (
	id uuid PRIMARY KEY DEFAULT uuidv7(),
	tipo text NOT NULL,
	carga jsonb NOT NULL DEFAULT '{}',
	estado text NOT NULL DEFAULT 'pendiente',
	intentos integer NOT NULL DEFAULT 0,
	proximo_intento timestamptz NOT NULL DEFAULT now(),
	error text,
	creado_en timestamptz NOT NULL DEFAULT now(),
	tomado_en timestamptz
);
CREATE INDEX jobs_pendientes_idx ON jobs (proximo_intento) WHERE estado = 'pendiente';
