// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/mensajes (chat, exige sesión).
// RESPONSIBILITY: Listar mensajes del chat en 200.
// MAIN OPERATION: mensajesListarHandler lista el chat (la ruta la pone routes.ts).

import { listarMensajes } from '../services/mensajes.ts';
import { usuarioOpcional } from '../../auth/guard.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

export const mensajesListarHandler = handler({
	params: UuidParam,
	handler: async (c, { params }) => {
		let visor: string | null = null;
		try { visor = (await usuarioOpcional(c))?.userId ?? null; } catch { visor = null; }
		return c.json(await listarMensajes(params.id, visor), 200);
	},
});
