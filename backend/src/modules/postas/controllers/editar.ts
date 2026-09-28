// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edita la posta propia).
// RESPONSIBILITY: Editar con autoría en el mismo UPDATE (ajena es 404).
// MAIN OPERATION: editarHandler edita la posta propia (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { EditarPostaInput } from 'posta-shared';
import { editarPosta } from '../services/editar.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

// Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
// precio/lugar llegan en el crudo (el esquema shared los recorta): se fusionan acá.
export const editarHandler = handler({
	params: UuidParam,
	body: EditarPostaInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const crudo = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
		const extra: Record<string, unknown> =
			crudo['precio'] !== undefined || crudo['lugar'] !== undefined
				? {
						...(crudo['precio'] !== undefined ? { precio: crudo['precio'] } : {}),
						...(crudo['lugar'] !== undefined ? { lugar: crudo['lugar'] } : {})
					}
				: {};
		return c.json(await editarPosta(me.userId, params.id, { ...(body as object), ...extra }), 200);
	},
});
