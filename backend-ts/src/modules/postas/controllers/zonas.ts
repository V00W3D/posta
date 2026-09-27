// TYPE: Functional
// ROLE: Endpoint GET /zonas (catálogo público).
// RESPONSIBILITY: Listar zonas en 200.
// MAIN OPERATION: zonasHandler lista zonas (la ruta la pone routes.ts).

import { listarZonas } from '../services/zona.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const zonasHandler = crearHandler({
	handler: async (c) => {
		return c.json(await listarZonas(), 200);
	},
});
