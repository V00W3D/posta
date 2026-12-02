-- TYPE: Declarative/Data
-- ROLE: Migración 0068 fuera el teléfono (USR-04).
-- RESPONSIBILITY: Quitar phone/vphone y rehacer la vista v_users_full sin ellas.
-- DEFINES: users sin las dos columnas; down: volver a crearlas y a la vista original.
--> statement-breakpoint
DROP VIEW IF EXISTS "v_users_full";
--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "phone";
--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "vphone";
--> statement-breakpoint
CREATE VIEW "v_users_full" AS
SELECT u.id,
    u.username,
    u.email,
    u.vemail,
    r.name AS role,
    g.name AS sex,
    ( SELECT user_names.name
           FROM user_names
          WHERE user_names.user_id = u.id AND user_names.kind = 'first'::text
          ORDER BY user_names."position"
         LIMIT 1) AS first_name,
    ( SELECT string_agg(user_names.name, ' '::text ORDER BY user_names."position") AS string_agg
           FROM user_names
          WHERE user_names.user_id = u.id AND user_names.kind = 'additional'::text) AS additional_names,
    ( SELECT string_agg(user_names.name, ' '::text ORDER BY user_names."position") AS string_agg
           FROM user_names
          WHERE user_names.user_id = u.id AND user_names.kind = 'last'::text) AS last_names,
    u.deleted,
    u.deleted_at,
    u.created_at
   FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN sexes g ON g.id = u.sex_id
  ORDER BY u.id;
--> statement-breakpoint
-- DOWN: recrear phone/vphone y volver a la vista con ambas columnas.
