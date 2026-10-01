// TYPE: Functional
// ROLE: Endpoint GET /admin/users (lista con buscador y filtros, solo admin).
// RESPONSIBILITY: Listar con q/rol/estado/tipo + paginacion() en 200 exigiendo AdminUser.
// MAIN OPERATION: listarHandler lista usuarios (la ruta la pone routes.ts).

import * as v from 'valibot';
import { listarUsuarios } from '../services/admin.ts';
import { handler, EntradasPaginacion, paginacion, paginado } from '../../../utils/handlers.ts';
import { BUSQUEDA_LIMITS } from 'posta-shared';

const AdminUsersQuery = v.object({
	...EntradasPaginacion,
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.qAdmin.max, 'la búsqueda es muy larga')), undefined),
	rol: v.optional(v.picklist(['admin', 'user'], 'rol vale admin o user'), undefined),
	estado: v.optional(v.picklist(['activo', 'baja'], 'estado vale activo o baja'), undefined),
	tipo: v.optional(v.picklist(['persona', 'empresa'], 'tipo vale persona o empresa'), undefined)
});

export const listarHandler = handler({
	query: AdminUsersQuery,
	handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query, 'admin');
		const { filas, total } = await listarUsuarios(limit, offset, {
			q: query.q,
			rol: query.rol,
			estado: query.estado,
			tipo: query.tipo
		});
		paginado(c, total, limit, offset);
		return c.json(filas, 200);
	}
});
