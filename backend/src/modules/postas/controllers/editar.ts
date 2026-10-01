// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edita la posta propia).
// RESPONSIBILITY: Editar con el guard único de autoría (ajena es 403).
// MAIN OPERATION: editarHandler edita la posta propia (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { EditarPostaInput } from 'posta-shared';
import { editarPosta } from '../services/editar.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';

// Edita la posta (la autoría la exige el guard único: ajena es 403).
// El esquema shared ya valida precio/lugar/disponibilidad/estilo (mismo alta).
export const editarHandler = handler({
	params: UuidParam,
	body: EditarPostaInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		return c.json(await editarPosta(me.userId, params.id, body as object), 200);
	},
});
