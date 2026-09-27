// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id (archiva la posta propia, baja lógica).
// RESPONSIBILITY: Borrar devolviendo 204 sin cuerpo.
// MAIN OPERATION: borrarHandler archiva la posta propia (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { borrarPosta } from '../services/borrar.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

// Archiva la posta propia (baja lógica); 204 sin cuerpo.
export const borrarHandler = crearHandler({
	params: UuidParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		await borrarPosta(me.userId, params.id);
		return c.body(null, 204);
	},
});
