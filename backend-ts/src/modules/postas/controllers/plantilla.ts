// TYPE: Functional
// ROLE: Endpoint GET /plantillas/:categoria (catálogo público).
// RESPONSIBILITY: Devolver la plantilla de la categoría en 200.
// MAIN OPERATION: plantillaHandler devuelve la plantilla (la ruta la pone routes.ts).

import { verPlantilla } from '../services/plantilla.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const plantillaHandler = crearHandler({
	handler: async (c) => {
		return c.json(await verPlantilla(c.req.param('categoria') as string), 200);
	},
});
