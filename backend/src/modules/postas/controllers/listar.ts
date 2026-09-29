// TYPE: Functional
// ROLE: Endpoint GET /postas (cartelera activa con paginado en headers).
// RESPONSIBILITY: Listar con limit/offset y headers X-Total-Count/X-Has-More.
// MAIN OPERATION: listarHandler devuelve la cartelera activa (la ruta la pone routes.ts).

import { listarPostas } from '../services/listar.ts';
import { usuarioOpcional } from '../../auth/guard.ts';
import { handler } from '../../../utils/handlers.ts';
import { normalizarPaginacion } from 'posta-shared';

// Cartelera activa con paginado en headers (topes de PAGINACION_LIMITS.cartelera).
export const listarHandler = handler({
	handler: async (c) => {
		const me = await usuarioOpcional(c);
		const { filas, total } = await listarPostas(c.req.query('limit'), c.req.query('offset'), me?.userId ?? null);
		const { limit, offset } = normalizarPaginacion(c.req.query('limit'), c.req.query('offset'), 'cartelera');
		c.header('X-Total-Count', String(total));
		c.header('X-Has-More', String(offset + limit < Number(total)));
		return c.json(filas, 200);
	},
});
