// TYPE: Functional
// ROLE: Endpoint DELETE /borradores/:id (descarta el borrador pendiente).
// RESPONSIBILITY: Descartar devolviendo 200 {borrador_id, estado}.
// MAIN OPERATION: descartarHandler descarta el borrador (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { descartarBorrador } from '../services/borradores.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Descarta el borrador pendiente; 200 {borrador_id, estado}.
export const descartarHandler = crearHandler({
	handler: async (c) => {
		const me = usuarioDe(c);
		return c.json(await descartarBorrador(me.userId, c.req.param('id') as string), 200);
	},
});
