// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/mensajes (chat, exige sesión).
// RESPONSIBILITY: Listar mensajes del chat en 200.
// MAIN OPERATION: mensajesListarHandler lista el chat (la ruta la pone routes.ts).

import { listarMensajes } from '../services/mensajes.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

export const mensajesListarHandler = crearHandler({
	params: UuidParam,
	handler: async (c, { params }) => {
		return c.json(await listarMensajes(params.id), 200);
	},
});
