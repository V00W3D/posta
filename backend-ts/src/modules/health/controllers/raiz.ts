// TYPE: Functional
// ROLE: Sonda liveness GET / (objeto plano, no-store).
// RESPONSIBILITY: Exponer liveness delegando a services con Cache-Control: no-store.
// MAIN OPERATION: raizHandler responde liveness (la ruta la pone routes.ts).

import { estadoLiveness } from '../services/salud.ts';
import { crearHandler } from '../../../utils/handlers.ts';

export const raizHandler = crearHandler({
	handler: (c) => {
		c.header('Cache-Control', 'no-store');
		const { status, cuerpo } = estadoLiveness();
		return c.json(cuerpo, status as 200);
	},
});
