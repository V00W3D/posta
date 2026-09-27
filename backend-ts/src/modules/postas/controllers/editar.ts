// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edita la posta propia).
// RESPONSIBILITY: Editar con autoría en el mismo UPDATE (ajena es 404).
// MAIN OPERATION: editarHandler edita la posta propia (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { EditarPostaInput } from '../contracts/editar.ts';
import { editarPosta } from '../services/editar.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

// Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
export const editarHandler = crearHandler({
	params: UuidParam,
	body: EditarPostaInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		return c.json(await editarPosta(me.userId, params.id, body), 200);
	},
});
