-- Retiro de canales ayuda/alertas: el contenido existente pasa a global (sin borrar).
UPDATE postas SET canal = 'global' WHERE canal IN ('ayuda', 'alertas');
