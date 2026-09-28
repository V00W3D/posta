// TYPE: Functional
// ROLE: Endpoints de guardados: guardar, quitar y listar los favoritos propios.
// RESPONSIBILITY: Responder guardar/quitar/listar con sesión y 404 sin oráculo.
// MAIN OPERATION: guardarHandler responde 201/200 idempotente (la ruta la pone routes.ts).

import { HTTPException } from 'hono/http-exception';
import { usuarioDe } from '../../auth/guard.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';
import { guardadosDe, guardarPosta, quitarGuardado } from '../services/guardados.ts';
import { postaActivaPorId, postaJson } from '../services/store.ts';

// POST /postas/:id/guardar: idempotente (201 nuevo, 200 ya guardada); 404 si la posta no está.
export const guardarHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		if (!(await postaActivaPorId(params.id))) throw new HTTPException(404, { message: 'No encontrado' });
		const nuevo = await guardarPosta(me.userId, params.id);
		return c.json({ guardada: true }, nuevo ? 201 : 200);
	}
});

// DELETE /postas/:id/guardar: idempotente, siempre 204.
export const quitarGuardadoHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		await quitarGuardado(usuarioDe(c).userId, params.id);
		return c.body(null, 204);
	}
});

// GET /cuenta/guardados: lista propia paginada como el feed.
export const guardadosListarHandler = handler({
	handler: async (c) => {
		const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') ?? 20) || 20));
		const offset = Math.max(0, Number(c.req.query('offset') ?? 0) || 0);
		const { filas, total } = await guardadosDe(usuarioDe(c).userId, limit, offset);
		c.header('X-Total-Count', String(total));
		return c.json(filas.map((r) => postaJson(r)), 200);
	}
});
