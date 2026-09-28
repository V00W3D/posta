// TYPE: Functional
// ROLE: Endpoint de reporte de postas (con sesión, 404 sin oráculo).
// RESPONSIBILITY: Responder reportar idempotente con motivo 1–200.
// MAIN OPERATION: reportarHandler responde 201/200 idempotente (la ruta la pone routes.ts).

import { HTTPException } from 'hono/http-exception';
import { usuarioDe } from '../../auth/guard.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';
import { reportarPosta, validarMotivo } from '../services/reportes.ts';
import { postaActivaPorId } from '../services/store.ts';

// POST /postas/:id/reportar: idempotente (201 nuevo, 200 ya reportada); 404 si la posta no está.
export const reportarHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		let body: { motivo?: unknown } = {};
		try {
			body = await c.req.json();
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: motivo mide 1 a 200 caracteres' });
		}
		const motivo = validarMotivo(body.motivo);
		const me = usuarioDe(c);
		if (!(await postaActivaPorId(params.id))) throw new HTTPException(404, { message: 'No encontrado' });
		const nuevo = await reportarPosta(me.userId, params.id, motivo);
		return c.json({ reportada: true }, nuevo ? 201 : 200);
	}
});
