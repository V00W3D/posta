// TYPE: Functional
// ROLE: Endpoint GET /admin/users (lista usuarios, solo admin).
// RESPONSIBILITY: Listar con limit/offset en 200 exigiendo AdminUser.
// MAIN OPERATION: listarHandler lista usuarios (la ruta la pone routes.ts).

import { listarUsuarios } from '../services/admin.ts';
import { handler, PaginacionQuery, paginacion, paginado } from '../../../utils/handlers.ts';

export const listarHandler = handler({
	query: PaginacionQuery,
	handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query, 'admin');
		const { filas, total } = await listarUsuarios(limit, offset);
		paginado(c, total, limit, offset);
		return c.json(filas, 200);
	},
});
