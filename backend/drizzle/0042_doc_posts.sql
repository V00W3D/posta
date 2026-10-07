-- 0042: la posta es un documento por bloques. Mueren titulo/cuerpo/fotos.
ALTER TABLE postas ADD COLUMN doc JSONB NOT NULL DEFAULT '[]';
ALTER TABLE postas ADD COLUMN doc_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE postas DROP COLUMN titulo;
ALTER TABLE postas DROP COLUMN cuerpo;
ALTER TABLE postas DROP COLUMN fotos;
