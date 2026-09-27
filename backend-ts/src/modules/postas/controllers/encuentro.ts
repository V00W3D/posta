// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/encuentro (fija encuentro, solo participantes).
// RESPONSIBILITY: Fijar con items date+attribute y constancia en el chat (201).
// MAIN OPERATION: encuentroHandler fija el encuentro (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { EncuentroInput } from '../contracts/mensajes.ts';
import { fijarEncuentro } from '../services/mensajes.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat; 201.
export const encuentroHandler = crearHandler({
	params: UuidParam,
	body: EncuentroInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		return c.json(await fijarEncuentro(me.userId, params.id, body.lugar, body.cuando), 201);
	},
});
