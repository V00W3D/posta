-- AUD-eventos: asistencia con aprobación (público auto-confirma, privado requiere autor).
ALTER TABLE postas ADD COLUMN modo_evento text NOT NULL DEFAULT 'publico';
CREATE TABLE asistencias (
	id uuid PRIMARY KEY DEFAULT uuidv7(),
	post_id uuid NOT NULL REFERENCES postas(id) ON DELETE CASCADE,
	user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	estado text NOT NULL DEFAULT 'pendiente',
	creado_en timestamptz NOT NULL DEFAULT now(),
	UNIQUE (post_id, user_id)
);
CREATE INDEX asistencias_post_idx ON asistencias (post_id) WHERE estado IN ('pendiente', 'confirmada');
