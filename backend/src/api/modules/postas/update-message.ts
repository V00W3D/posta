// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/mensajes/:mensajeId (edits the own message).
// RESPONSIBILITY: Declaring its own contract and editing via the service.
// MAIN OPERATION: updateMessage is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { CrearMensajeInput } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { editarMensaje } from '../../../modules/postas/services/mensajes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, own message within
 * 15 minutes, foreign is 403, malformed ids are 404 without oracle.
 */
export const UpdateMessageContract = {
	path: '/postas/:id/mensajes/:mensajeId',
	method: 'PATCH',
	summary: 'Edit the own chat message.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{
			from: 'params',
			schema: v.object({ id: v.pipe(v.string(), v.uuid()), mensajeId: v.pipe(v.string(), v.uuid()) })
		},
		{ from: 'body', schema: CrearMensajeInput }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Sin permiso', 404: 'No encontrado' },
	examples: [
		{
			title: 'fix typo',
			sends: { cuerpo: 'Paso mañana a las 15' },
			answers: { id: '0f3b2a1e-...' },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /postas/:id/mensajes/:mensajeId.
 * Mount it with `app.route('/', updateMessage)`.
 */
export const updateMessage = defineEndpoint(UpdateMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return editarMensaje(
		ctx.user.userId,
		String(ctx.params['id']),
		String(ctx.params['mensajeId']),
		String(ctx.body['cuerpo'])
	);
});
