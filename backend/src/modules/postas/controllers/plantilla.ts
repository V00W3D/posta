// TYPE: Functional
// ROLE: Endpoint GET /plantillas/:categoria (catálogo público).
// RESPONSIBILITY: Devolver la plantilla de la categoría en 200.
// MAIN OPERATION: plantillaHandler devuelve la plantilla (la ruta la pone routes.ts).

import { verPlantilla } from '../services/plantilla.ts';
import { handler } from '../../../utils/handlers.ts';

export const plantillaHandler = handler({
	handler: async (c) => {
		const r = await verPlantilla(c.req.param('categoria') as string);
		c.header('Cache-Control', 'public, max-age=300');
		return c.json(r, 200);
	},
});
