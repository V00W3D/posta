-- 0047: lazos bilaterales amistad/mejor (REL-02). La amistad y los mejores
-- son un camino propio: handshake por pedido mutuo, y al aceptarse borran
-- el seguir en ambos sentidos (ya no son seguidores, son su x).
ALTER TABLE vinculos DROP CONSTRAINT IF EXISTS vinculos_tipo_check;
ALTER TABLE vinculos ADD CONSTRAINT vinculos_tipo_check
	CHECK (tipo IN ('sigue', 'cercano', 'bloqueo', 'silencio', 'pareja', 'amistad', 'mejor'));

ALTER TABLE notificaciones DROP CONSTRAINT IF EXISTS notificaciones_tipo_check;
ALTER TABLE notificaciones ADD CONSTRAINT notificaciones_tipo_check
	CHECK (tipo IN ('seguidor_nuevo', 'solicitud_seguimiento', 'solicitud_aceptada', 'adhesion', 'mensaje_posta', 'mensaje_directo', 'resuelta', 'invitacion_grupo', 'solicitud_grupo', 'moderacion', 'pareja', 'amistad', 'mejor'));
