// TYPE: Functional
// ROLE: Sonda liveness HEAD / (sin cuerpo, no-store).
// RESPONSIBILITY: Responder HEAD / con 200 vacío y Cache-Control: no-store.
// MAIN OPERATION: raizHeadHandler responde HEAD vacío (la ruta la pone routes.ts).

import { crearHandler } from '../../../utils/handlers.ts';

export const raizHeadHandler = crearHandler({
	handler: (c) => {
		c.header('Cache-Control', 'no-store');
		return c.body(null, 200);
	},
});
