// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/mensajes (publishes in the chat).
// RESPONSIBILITY: Declaring its own contract and creating via the service.
// MAIN OPERATION: createMessage is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { CrearMensajeInput } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { crearMensaje } from '../../../modules/postas/services/mensajes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write with message quota,
 * answers 201 with the message plus the detections the service found.
 */
export const CreateMessageContract = {
	path: '/postas/:id/mensajes',
	method: 'POST',
	summary: 'Publish a message in the posta chat.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, limitar('mensaje')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: CrearMensajeInput }
	],
	O: v.unknown(),
	outcomes: {
		201: 'Creado',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'chat line',
			sends: { cuerpo: 'Paso mañana a la tarde' },
			answers: { mensaje: { id: '0f3b2a1e-...' } },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /postas/:id/mensajes.
 * Mount it with `app.route('/', createMessage)`.
 */
export const createMessage = defineEndpoint(CreateMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { mensaje, detecciones } = await crearMensaje(
		ctx.user.userId,
		String(ctx.params['id']),
		String(ctx.body['cuerpo'])
	);
	return { status: 201, body: { mensaje, detecciones } };
});
