// TYPE: Functional
// ROLE: Endpoint PATCH /admin/users/:id/restaurar (revierte baja lógica, solo admin).
// RESPONSIBILITY: Restaurar con log de auditoría y devolver la fila en 200.
// MAIN OPERATION: restaurarHandler restaura (la ruta la pone routes.ts).

import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { restaurar } from '../services/admin.ts';
import { auditar } from '../services/auditoria.ts';
import { handler, UuidParam } from '../../../api/validation.ts';

export const restaurarHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		const admin = usuarioDe(c);
		const id = params.id;
		const fila = await restaurar(id);
		await auditar(admin.userId, 'usuario_restaurado', { tipo: 'usuario', id }, null, ipDe(c));
		return c.json(fila, 200);
	}
});
