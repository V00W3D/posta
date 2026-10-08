-- 0048: visibilidad de posta por lazo bilateral (REL-03). Amigos, mejores y
-- pareja son audiencias propias: el lazo aceptado del visor hacia el autor.
ALTER TABLE postas DROP CONSTRAINT IF EXISTS postas_visibilidad_chk;
ALTER TABLE postas ADD CONSTRAINT postas_visibilidad_chk
	CHECK (visibilidad IN ('publica','seguidores','cercanos','grupo','personalizada','solo_yo','amigos','mejores','pareja'));
