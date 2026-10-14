-- TYPE: Declarative/Data
-- ROLE: Migración 0063 tipo de aviso evento_manana (SIT-143).
-- RESPONSIBILITY: Ampliar notificaciones_tipo_check con 'evento_manana' (recordatorio 24h); restaura 'datos_listos' que la 0047 perdió al reescribir el check. Sin tocar filas.
-- DEFINES: CHECK notificaciones_tipo_check con 15 valores; down: vuelve al check de 13.
--> statement-breakpoint
ALTER TABLE "notificaciones" DROP CONSTRAINT IF EXISTS "notificaciones_tipo_check";
--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_tipo_check" CHECK ("tipo" IN ('seguidor_nuevo','solicitud_seguimiento','solicitud_aceptada','adhesion','mensaje_posta','mensaje_directo','resuelta','invitacion_grupo','solicitud_grupo','moderacion','pareja','amistad','mejor','datos_listos','evento_manana'));
--> statement-breakpoint
-- DOWN: ALTER TABLE "notificaciones" DROP CONSTRAINT "notificaciones_tipo_check"; ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_tipo_check" CHECK ("tipo" IN ('seguidor_nuevo','solicitud_seguimiento','solicitud_aceptada','adhesion','mensaje_posta','mensaje_directo','resuelta','invitacion_grupo','solicitud_grupo','moderacion','pareja','amistad','mejor'));
