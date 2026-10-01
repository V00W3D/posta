-- TYPE: Declarative/Data
-- ROLE: Migración 0030 tipo de aviso datos_listos (PRIV-05).
-- RESPONSIBILITY: Ampliar notificaciones_tipo_check con 'datos_listos' (aviso de copia lista); sin tocar filas.
-- DEFINES: CHECK notificaciones_tipo_check con 11 valores; down: vuelve al check de 10.
--> statement-breakpoint
ALTER TABLE "notificaciones" DROP CONSTRAINT IF EXISTS "notificaciones_tipo_check";
--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_tipo_check" CHECK ("tipo" IN ('seguidor_nuevo','solicitud_seguimiento','solicitud_aceptada','adhesion','mensaje_posta','mensaje_directo','resuelta','invitacion_grupo','solicitud_grupo','moderacion','datos_listos'));
--> statement-breakpoint
-- DOWN: ALTER TABLE "notificaciones" DROP CONSTRAINT "notificaciones_tipo_check"; ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_tipo_check" CHECK ("tipo" IN ('seguidor_nuevo','solicitud_seguimiento','solicitud_aceptada','adhesion','mensaje_posta','mensaje_directo','resuelta','invitacion_grupo','solicitud_grupo','moderacion'));
