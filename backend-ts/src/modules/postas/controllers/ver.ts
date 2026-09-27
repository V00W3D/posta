// TYPE: Functional
// ROLE: Endpoint GET /postas/:id (detalle público, 404 sin oráculo).
// RESPONSIBILITY: Devolver el detalle vigente aunque resuelta.
// MAIN OPERATION: verHandler devuelve el detalle (la ruta la pone routes.ts).

import { verPosta } from '../services/detalle.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
export const verHandler = crearHandler({
	params: UuidParam,
	handler: async (c, { params }) => {
		return c.json(await verPosta(params.id), 200);
	},
});
