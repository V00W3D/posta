// TYPE: Functional
// ROLE: Endpoint DELETE /admin/users/:id (baja lógica, solo admin).
// RESPONSIBILITY: Dar de baja con log de auditoría y 204 sin cuerpo.
// MAIN OPERATION: bajaHandler da de baja (la ruta la pone routes.ts).

import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { darDeBaja } from '../services/admin.ts';
import { auditar } from '../services/auditoria.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

export const bajaHandler = handler({
	params: UuidParam,
	handler: async (c) => {
		const admin = usuarioDe(c);
		const id = c.req.param('id') as string;
		await darDeBaja(id);
		await auditar(admin.userId, 'usuario_baja', { tipo: 'usuario', id }, null, ipDe(c));
		return c.body(null, 204);
	},
});
