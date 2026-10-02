// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id/mensajes/:mensajeId (deletes the own message).
// RESPONSIBILITY: Declaring its own contract and deleting via the service.
// MAIN OPERATION: deleteMessage is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { borrarMensaje } from '../../../modules/postas/services/mensajes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, own message (foreign 403),
 * always 204 idempotent, malformed ids are 404 without oracle.
 */
export const DeleteMessageContract = {
	path: '/postas/:id/mensajes/:mensajeId',
	method: 'DELETE',
	summary: 'Delete the own chat message.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{
			from: 'params',
			schema: v.object({ id: v.pipe(v.string(), v.uuid()), mensajeId: v.pipe(v.string(), v.uuid()) })
		}
	],
	outcomes: { 204: 'Borrado', 401: 'Sin sesión', 403: 'Sin permiso', 404: 'No encontrado' },
	examples: [{ title: 'remove mine', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /postas/:id/mensajes/:mensajeId.
 * Mount it with `app.route('/', deleteMessage)`.
 */
export const deleteMessage = defineEndpoint(DeleteMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await borrarMensaje(ctx.user.userId, String(ctx.params['id']), String(ctx.params['mensajeId']));
	return { status: 204 };
});
