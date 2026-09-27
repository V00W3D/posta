// TYPE: Functional
// ROLE: Endpoint GET /admin/users (lista usuarios, solo admin).
// RESPONSIBILITY: Listar con limit/offset en 200 exigiendo AdminUser.
// MAIN OPERATION: listarHandler lista usuarios (la ruta la pone routes.ts).

import { listarUsuarios } from '../services/admin.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const listarHandler = crearHandler({
	handler: async (c) => {
		const filas = await listarUsuarios(c.req.query('limit'), c.req.query('offset'));
		return c.json(filas, 200);
	},
});
