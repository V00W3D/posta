-- TYPE: Declarative/Data
-- ROLE: Migración 0070 sin veredictos de IA en publicaciones.
-- RESPONSIBILITY: Eliminar el juicio de postas: la tabla de juicios y la de veredictos que el feed mostraba. El juicio de chats (chat_juicios) queda.
-- DEFINES: sin post_juicios ni post_veredictos; down: recrearlas vacías con su forma vigente.
--> statement-breakpoint
DROP TABLE IF EXISTS "post_veredictos";
--> statement-breakpoint
DROP TABLE IF EXISTS "post_juicios";
--> statement-breakpoint
-- DOWN: recrear post_juicios (id, posta_id, tipo, contenido, confianza, juez, created_at) y
-- post_veredictos (posta_id, tipo, ganador, porcentaje, votos, contenido, actualizado_en).
