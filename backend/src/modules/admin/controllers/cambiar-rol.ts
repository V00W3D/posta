// TYPE: Functional
// ROLE: Endpoint PATCH /admin/users/:id/rol (cambia el rol, solo admin).
// RESPONSIBILITY: Cambiar rol con log de auditoría y devolver la fila en 200.
// MAIN OPERATION: cambiarRolHandler cambia el rol (la ruta la pone routes.ts).

import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { CambiarRolInput } from '../contracts/admin.ts';
import { cambiarRol } from '../services/admin.ts';
import { auditar } from '../services/auditoria.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

export const cambiarRolHandler = handler({
	params: UuidParam,
	body: CambiarRolInput,
	handler: async (c, { body }) => {
		const admin = usuarioDe(c);
		const id = c.req.param('id') as string;
		const fila = await cambiarRol(id, body.role, admin.userId);
		await auditar(admin.userId, 'rol_cambiado', { tipo: 'usuario', id }, { rol: body.role }, ipDe(c));
		return c.json(fila, 200);
	},
});
