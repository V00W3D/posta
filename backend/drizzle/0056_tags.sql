-- TAG-01: etiquetas automáticas del clasificador de texto (array, sin repetir).
ALTER TABLE postas ADD COLUMN tags text[] NOT NULL DEFAULT '{}';
