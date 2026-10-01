// TYPE: Functional
// ROLE: Endpoint GET /plantillas/:categoria (catálogo público).
// RESPONSIBILITY: Devolver la plantilla de la categoría en 200.
// MAIN OPERATION: plantillaHandler devuelve la plantilla (la ruta la pone routes.ts).

import * as v from 'valibot';
import { verPlantilla } from '../services/plantilla.ts';
import { handler } from '../../../utils/handlers.ts';

const CategoriaParam = v.object({ categoria: v.pipe(v.string(), v.minLength(1)) });

export const plantillaHandler = handler({
	params: CategoriaParam,
	handler: async (c, { params }) => {
		const r = await verPlantilla(params.categoria);
		c.header('Cache-Control', 'public, max-age=300');
		return c.json(r, 200);
	},
});
