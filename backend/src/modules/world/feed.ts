// TYPE: Functional
// ROLE: Endpoint GET /feed (todas las postas con flag resolved y paginado).
// RESPONSIBILITY: Listar el feed global con limit/offset y X-Total-Count.
// MAIN OPERATION: feedHandler devuelve el feed (la ruta la pone world/routes.ts).

import { listarFeed } from '../postas/services/store.ts';
import { postaJson } from '../postas/services/store.ts';
import { handler } from '../../utils/handlers.ts';

// Feed global con paginado en headers (limit default 20 máx 50, offset default 0).
export const feedHandler = handler({
	handler: async (c) => {
		const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') ?? 20) || 20));
		const offset = Math.max(0, Number(c.req.query('offset') ?? 0) || 0);
		const { filas, total } = await listarFeed(limit, offset);
		c.header('X-Total-Count', String(total));
		return c.json(filas.map((r) => postaJson(r)), 200);
	}
});
