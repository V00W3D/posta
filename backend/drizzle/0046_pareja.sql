-- 0046: ascensos de vínculo (REL-01). La pareja es un vínculo mutuo con
-- handshake: cada lado inserta 'pareja' pendiente; cuando existen los dos
-- sentidos, ambos pasan a aceptado. Sin autofila (ya la cubre el CHECK base).
ALTER TABLE vinculos DROP CONSTRAINT IF EXISTS vinculos_tipo_check;
ALTER TABLE vinculos ADD CONSTRAINT vinculos_tipo_check
	CHECK (tipo IN ('sigue', 'cercano', 'bloqueo', 'silencio', 'pareja'));

-- Aviso de pareja aceptada (se emite una sola vez, agrupado por pareja).
ALTER TABLE notificaciones DROP CONSTRAINT IF EXISTS notificaciones_tipo_check;
ALTER TABLE notificaciones ADD CONSTRAINT notificaciones_tipo_check
	CHECK (tipo IN ('seguidor_nuevo', 'solicitud_seguimiento', 'solicitud_aceptada', 'adhesion', 'mensaje_posta', 'mensaje_directo', 'resuelta', 'invitacion_grupo', 'solicitud_grupo', 'moderacion', 'pareja'));
