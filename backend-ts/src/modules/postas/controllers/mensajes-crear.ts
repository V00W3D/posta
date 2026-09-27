// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/mensajes (publica en el chat).
// RESPONSIBILITY: Crear mensaje (201 {mensaje,detecciones}) con sesión.
// MAIN OPERATION: mensajesCrearHandler publica en el chat (la ruta la pone routes.ts).

import type { Context } from 'hono';
import * as v from 'valibot';
import { usuarioDe } from '../../auth/guard.ts';
import { CrearMensajeInput } from '../contracts/mensajes.ts';
import { crearMensaje } from '../services/mensajes.ts';

export async function mensajesCrearHandler(c: Context): Promise<Response> {
	const me = usuarioDe(c);
	const input = c.req.valid('json' as never) as v.InferOutput<typeof CrearMensajeInput>;
	const { mensaje, detecciones } = await crearMensaje(
		me.userId,
		c.req.param('id') as string,
		input.cuerpo
	);
	return c.json({ mensaje, detecciones }, 201);
}
