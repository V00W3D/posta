// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edita la posta propia).
// RESPONSIBILITY: Editar con el guard único de autoría (ajena es 403).
// MAIN OPERATION: editarHandler edita la posta propia (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { EditarPostaInput } from 'posta-shared';
import { editarPosta } from '../services/editar.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

// Edita la posta (la autoría la exige el guard único: ajena es 403).
// precio/lugar/flex_price/disponible llegan en el crudo (el esquema shared los recorta): se fusionan acá.
export const editarHandler = handler({
	params: UuidParam,
	body: EditarPostaInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const crudo = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
		const extra: Record<string, unknown> = {};
		for (const k of ['precio', 'lugar', 'flex_price', 'disponible'])
			if (crudo[k] !== undefined) extra[k] = crudo[k];
		return c.json(await editarPosta(me.userId, params.id, { ...(body as object), ...extra }), 200);
	},
});
