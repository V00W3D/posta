// TYPE: Functional
// ROLE: Sonda readiness GET /lista (chequea DB, no-store).
// RESPONSIBILITY: Exponer readiness delegando a services con Cache-Control: no-store.
// MAIN OPERATION: listaHandler responde readiness (la ruta la pone routes.ts).

import { estadoReadiness } from '../services/salud.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const listaHandler = crearHandler({
	handler: async (c) => {
		c.header('Cache-Control', 'no-store');
		const { status, cuerpo } = await estadoReadiness();
		return c.json(cuerpo, status as 200);
	},
});
