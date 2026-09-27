// TYPE: Functional
// ROLE: Endpoint GET /postas (cartelera activa con paginado en headers).
// RESPONSIBILITY: Listar con limit/offset y headers X-Total-Count/X-Has-More.
// MAIN OPERATION: listarHandler devuelve la cartelera activa (la ruta la pone routes.ts).

import { listarPostas } from '../services/listar.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Cartelera activa con paginado en headers (limit default 100 máx 200, offset default 0).
export const listarHandler = crearHandler({
	handler: async (c) => {
		const { filas, total } = await listarPostas(c.req.query('limit'), c.req.query('offset'));
		const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') ?? 100) || 100));
		const offset = Math.max(0, Number(c.req.query('offset') ?? 0) || 0);
		c.header('X-Total-Count', String(total));
		c.header('X-Has-More', String(offset + limit < Number(total)));
		return c.json(filas, 200);
	},
});
