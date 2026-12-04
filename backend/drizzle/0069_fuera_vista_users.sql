-- TYPE: Declarative/Data
-- ROLE: Migración 0069 fuera v_users_full.
-- RESPONSIBILITY: Eliminar la vista de reporte que nadie consultaba y que sólo ataba las columnas de teléfono.
-- DEFINES: sin vista v_users_full; down: recrearla con las columnas vigentes.
--> statement-breakpoint
DROP VIEW IF EXISTS "v_users_full";
--> statement-breakpoint
-- DOWN: recrear la vista con id, username, email, vemail, nombres, rol, sexo y marcas de baja.
