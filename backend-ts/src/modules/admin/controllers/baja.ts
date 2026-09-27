// TYPE: Functional
// ROLE: Endpoint DELETE /admin/users/:id (baja lógica, solo admin).
// RESPONSIBILITY: Dar de baja con log de auditoría y 204 sin cuerpo.
// MAIN OPERATION: bajaHandler da de baja (la ruta la pone routes.ts).

import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { darDeBaja } from '../services/admin.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const bajaHandler = crearHandler({
	handler: async (c) => {
		const admin = usuarioDe(c);
		const id = c.req.param('id') as string;
		await darDeBaja(id);
		console.info(JSON.stringify({ evento: 'usuario dado de baja', ...{ userId: id, actor: admin.userId, ip: ipDe(c) } }));
		return c.body(null, 204);
	},
});
