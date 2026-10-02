// TYPE: Functional
// ROLE: Endpoint DELETE /mensajes/:id (delete own direct).
// RESPONSIBILITY: Declaring its own contract and deleting via the service.
// MAIN OPERATION: deleteDirect is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { borrarDirecto } from '../../../modules/social/directos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, only own message
 * (someone else's is 404), always 204.
 */
export const DeleteDirectContract = {
	path: '/mensajes/:id',
	method: 'DELETE',
	summary: 'Delete my direct message.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Borrado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'borra', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /mensajes/:id.
 * Mount it with `app.route('/', deleteDirect)`.
 */
export const deleteDirect = defineEndpoint(DeleteDirectContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await borrarDirecto(ctx.user.userId, String(ctx.params['id']));
	return { status: 204 };
});
