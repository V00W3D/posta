// TYPE: Functional
// ROLE: Endpoint GET /auth/me de auth.
// RESPONSIBILITY: Devolver la identidad de la sesión vigente (200 {user_id,username,tipo_cuenta,rol,email_verificado} sin sensibles).
// MAIN OPERATION: meHandler lee el usuario del guard y responde su identidad (la ruta la pone routes.ts).

import { and, eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { roles, users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { usuarioDe } from '../guard.ts';
import { handler } from '../../../utils/handlers.ts';
import { LEGALES_VERSION } from '../../legales/contenido.ts';

// Identidad de la sesión vigente; sin sesión el guard ya devolvió 401.
export const meHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		const filas = await orm()
			.select({
				userId: users.id,
				username: users.username,
				tipoCuenta: users.tipoCuenta,
				rol: roles.name,
				vemail: users.vemail,
				terminosVersion: users.terminosVersion
			})
			.from(users)
			.innerJoin(roles, eq(roles.id, users.roleId))
			.where(and(eq(users.id, me.userId), eq(users.deleted, false)))
			.limit(1);
		const row = filas[0];
		if (!row) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		return c.json(
			{ user_id: row.userId, username: row.username, tipo_cuenta: row.tipoCuenta, rol: row.rol, email_verificado: row.vemail != null, terminos_aceptados: row.terminosVersion === LEGALES_VERSION, terminos_version: LEGALES_VERSION },
			200
		);
	}
});
