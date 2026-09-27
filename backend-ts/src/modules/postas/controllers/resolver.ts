// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/resolver (marca la posta propia resuelta).
// RESPONSIBILITY: Resolver con expirada cerrada sola en 400.
// MAIN OPERATION: resolverHandler marca resuelta (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { resolverPosta } from '../services/resolver.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

// Marca la posta propia como resuelta (expira se cierra sola: 400).
export const resolverHandler = crearHandler({
	params: UuidParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		return c.json(await resolverPosta(me.userId, params.id), 200);
	},
});
