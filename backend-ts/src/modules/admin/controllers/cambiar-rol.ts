// TYPE: Functional
// ROLE: Endpoint PATCH /admin/users/:id/rol (cambia el rol, solo admin).
// RESPONSIBILITY: Cambiar rol con log de auditoría y devolver la fila en 200.
// MAIN OPERATION: cambiarRolHandler cambia el rol (la ruta la pone routes.ts).

import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { CambiarRolInput } from '../contracts/admin.ts';
import { cambiarRol } from '../services/admin.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const cambiarRolHandler = crearHandler({
	body: CambiarRolInput,
	handler: async (c, { body }) => {
		const admin = usuarioDe(c);
		const id = c.req.param('id') as string;
		const fila = await cambiarRol(id, body.role);
		console.info(JSON.stringify({ evento: 'rol cambiado', ...{ userId: id, actor: admin.userId, ip: ipDe(c) } }));
		return c.json(fila, 200);
	},
});
