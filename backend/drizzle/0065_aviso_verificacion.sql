-- TYPE: Declarative/Data
-- ROLE: Migración 0065 tipo de aviso verificacion (VOL-03).
-- RESPONSIBILITY: Ampliar notificaciones_tipo_check con 'verificacion' (voto bilateral de volátiles). Sin tocar filas.
-- DEFINES: CHECK notificaciones_tipo_check con 16 valores; down: vuelve al check de 15.
--> statement-breakpoint
ALTER TABLE "notificaciones" DROP CONSTRAINT IF EXISTS "notificaciones_tipo_check";
--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_tipo_check" CHECK ("tipo" IN ('seguidor_nuevo','solicitud_seguimiento','solicitud_aceptada','adhesion','mensaje_posta','mensaje_directo','resuelta','invitacion_grupo','solicitud_grupo','moderacion','pareja','amistad','mejor','datos_listos','evento_manana','verificacion'));
--> statement-breakpoint
-- DOWN: ALTER TABLE "notificaciones" DROP CONSTRAINT IF EXISTS "notificaciones_tipo_check"; ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_tipo_check" CHECK ("tipo" IN ('seguidor_nuevo','solicitud_seguimiento','solicitud_aceptada','adhesion','mensaje_posta','mensaje_directo','resuelta','invitacion_grupo','solicitud_grupo','moderacion','pareja','amistad','mejor','datos_listos','evento_manana'));
