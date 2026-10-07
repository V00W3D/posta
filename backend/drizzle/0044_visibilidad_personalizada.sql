ALTER TABLE postas DROP CONSTRAINT IF EXISTS postas_visibilidad_chk;
ALTER TABLE postas ADD CONSTRAINT postas_visibilidad_chk CHECK (visibilidad IN ('publica', 'seguidores', 'cercanos', 'grupo', 'personalizada', 'solo_yo'));
