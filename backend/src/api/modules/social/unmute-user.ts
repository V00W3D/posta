// TYPE: Functional
// ROLE: Endpoint DELETE /usuarios/:username/silenciar (unmute).
// RESPONSIBILITY: Declaring its own contract and unmuting via the service.
// MAIN OPERATION: unmuteUser is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { desilenciar } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const UnmuteUserContract = {
	path: '/usuarios/:username/silenciar',
	method: 'DELETE',
	summary: 'Unmute a user.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	outcomes: { 204: 'Desilenciado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'desilencia', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /usuarios/:username/silenciar.
 * Mount it with `app.route('/', unmuteUser)`.
 */
export const unmuteUser = defineEndpoint(UnmuteUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await desilenciar(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});
