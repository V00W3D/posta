// TYPE: Functional
// ROLE: Endpoint GET /categorias (catálogo público).
// RESPONSIBILITY: Listar categorías en 200.
// MAIN OPERATION: categoriasHandler lista categorías (la ruta la pone routes.ts).

import { listarCategorias } from '../services/categorias.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const categoriasHandler = crearHandler({
	handler: async (c) => {
		return c.json(await listarCategorias(), 200);
	},
});
