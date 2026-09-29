// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/mensajes (chat paginado, exige sesión).
// RESPONSIBILITY: Listar mensajes (nuevos al final) con X-Total-Count/X-Has-More.
// MAIN OPERATION: mensajesListarHandler lista el chat paginado (la ruta la pone routes.ts).

import { listarMensajes } from '../services/mensajes.ts';
import { usuarioOpcional } from '../../auth/guard.ts';
import { handler, PaginacionQuery, paginacion, paginado, UuidParam } from '../../../utils/handlers.ts';

export const mensajesListarHandler = handler({
	params: UuidParam,
	query: PaginacionQuery,
	handler: async (c, { params, query }) => {
		let visor: string | null = null;
		try { visor = (await usuarioOpcional(c))?.userId ?? null; } catch { visor = null; }
		const { limit, offset } = paginacion(query, 'feed');
		const { mensajes, total } = await listarMensajes(params.id, visor, { limit, offset });
		paginado(c, total, limit, offset);
		return c.json(mensajes, 200);
	},
});
