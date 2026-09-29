// TYPE: Functional
// ROLE: Endpoint GET /categorias (catálogo público).
// RESPONSIBILITY: Listar categorías en 200.
// MAIN OPERATION: categoriasHandler lista categorías (la ruta la pone routes.ts).

import { listarCategorias } from '../services/categorias.ts';
import { handler } from '../../../utils/handlers.ts';

export const categoriasHandler = handler({
	handler: async (c) => {
		c.header('Cache-Control', 'public, max-age=300');
		return c.json(await listarCategorias(), 200);
	},
});
