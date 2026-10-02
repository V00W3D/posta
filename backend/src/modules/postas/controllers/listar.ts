// TYPE: Functional
// ROLE: Endpoint GET /postas (cartelera activa con paginado en headers).
// RESPONSIBILITY: Listar con limit/offset y headers X-Total-Count/X-Has-More.
// MAIN OPERATION: listarHandler devuelve la cartelera activa (la ruta la pone routes.ts).

import { listarPostas } from '../services/listar.ts';
import { usuarioOpcional } from '../../auth/guard.ts';
import { handler, PaginacionQuery, paginacion, paginado } from '../../../api/validation.ts';

// Cartelera activa con paginado en headers (topes de PAGINACION_LIMITS.cartelera).
export const listarHandler = handler({
	query: PaginacionQuery,
	handler: async (c, { query }) => {
		const me = await usuarioOpcional(c);
		const { limit, offset } = paginacion(query, 'cartelera');
		const { filas, total } = await listarPostas(limit, offset, me?.userId ?? null);
		paginado(c, total, limit, offset);
		return c.json(filas, 200);
	},
});
