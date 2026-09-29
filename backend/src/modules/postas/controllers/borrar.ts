// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id (archiva la posta propia, baja lógica).
// RESPONSIBILITY: Borrar devolviendo 200 idempotente.
// MAIN OPERATION: borrarHandler archiva la posta propia (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { borrarPosta } from '../services/borrar.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

// Archiva la posta propia (baja lógica); 200 idempotente (reintento también 200).
export const borrarHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		await borrarPosta(me.userId, params.id);
		return c.json({ ok: true }, 200);
	},
});
