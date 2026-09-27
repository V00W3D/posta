// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/posicion (mueve el papelito propio).
// RESPONSIBILITY: Mover con ajena en 403 (se ve la fila, se niega la acción).
// MAIN OPERATION: posicionHandler mueve el papelito propio (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { PosicionInput } from '../contracts/posicion.ts';
import { moverPosta } from '../services/posicion.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

// Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
export const posicionHandler = crearHandler({
	params: UuidParam,
	body: PosicionInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		return c.json(await moverPosta(me.userId, params.id, body.x, body.y), 200);
	},
});
