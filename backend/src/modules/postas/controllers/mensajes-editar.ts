// TYPE: Functional
// ROLE: Endpoints PATCH+DELETE /postas/:id/mensajes/:mensajeId (edición y borrado propios).
// RESPONSIBILITY: Editar (15 min) o borrar el propio mensaje; ajeno 403.
// MAIN OPERATION: mensajesEditarHandler y mensajesBorrarHandler (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { CrearMensajeInput } from 'posta-shared';
import { borrarMensaje, editarMensaje } from '../services/mensajes.ts';
import { handler, UuidParam } from '../../../utils/handlers.ts';
import * as v from 'valibot';

const MensajeParam = v.object({ id: UuidParam.entries.id, mensajeId: UuidParam.entries.id });

// Edita el propio mensaje dentro de los 15 minutos; ajeno → 403.
export const mensajesEditarHandler = handler({
	params: MensajeParam,
	body: CrearMensajeInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		return c.json(await editarMensaje(me.userId, params.id, params.mensajeId, body.cuerpo), 200);
	},
});

// Borra el propio mensaje; ajeno → 403 (ocultar ajeno queda TODO sin MOD-02).
export const mensajesBorrarHandler = handler({
	params: MensajeParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		await borrarMensaje(me.userId, params.id, params.mensajeId);
		return c.body(null, 204);
	},
});
