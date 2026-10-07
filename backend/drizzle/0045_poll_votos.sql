CREATE TABLE IF NOT EXISTS poll_votos (
	post_id UUID NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
	bloque_id TEXT NOT NULL,
	user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	opcion INTEGER NOT NULL CHECK (opcion >= 0 AND opcion <= 7),
	creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
	PRIMARY KEY (post_id, bloque_id, user_id, opcion)
);
CREATE INDEX IF NOT EXISTS poll_votos_post_bloque_idx ON poll_votos (post_id, bloque_id);
