-- TYPE: Declarative/Data
-- ROLE: Migración 0074 fuera el push.
-- RESPONSIBILITY: Borrar las suscripciones de notificaciones push, que salieron del alcance.
-- DEFINES: drop de push_suscripciones; down: la tabla vuelve vacía.
--> statement-breakpoint
DROP TABLE IF EXISTS "push_suscripciones";
--> statement-breakpoint
-- DOWN: recrear push_suscripciones (id, user_id, endpoint, p256dh, auth, created_at).
