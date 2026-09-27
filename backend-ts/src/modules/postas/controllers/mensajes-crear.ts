// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/mensajes (publica en el chat).
// RESPONSIBILITY: Crear mensaje (201 {mensaje,detecciones}) con sesión.
// MAIN OPERATION: mensajesCrearHandler publica en el chat (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { CrearMensajeInput } from '../contracts/mensajes.ts';
import { crearMensaje } from '../services/mensajes.ts';
import { crearHandler, UuidParam } from '../../../utils/handlers.ts';

export const mensajesCrearHandler = crearHandler({
	params: UuidParam,
	body: CrearMensajeInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const { mensaje, detecciones } = await crearMensaje(me.userId, params.id, body.cuerpo);
		return c.json({ mensaje, detecciones }, 201);
	},
});
