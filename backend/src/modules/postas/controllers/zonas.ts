// TYPE: Functional
// ROLE: Endpoint GET /zonas (catálogo público).
// RESPONSIBILITY: Listar zonas en 200.
// MAIN OPERATION: zonasHandler lista zonas (la ruta la pone routes.ts).

import { listarZonas } from '../services/zona.ts';
import { handler } from '../../../api/validation.ts';

export const zonasHandler = handler({
	handler: async (c) => {
		c.header('Cache-Control', 'public, max-age=300');
		return c.json(await listarZonas(), 200);
	},
});
