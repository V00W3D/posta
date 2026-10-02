// TYPE: Functional
// ROLE: Endpoint DELETE /usuarios/:username/seguir (unfollow).
// RESPONSIBILITY: Declaring its own contract and unfollowing via the service.
// MAIN OPERATION: unfollowUser is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { desvincular } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const UnfollowUserContract = {
	path: '/usuarios/:username/seguir',
	method: 'DELETE',
	summary: 'Unfollow a user.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	outcomes: { 204: 'Dejado de seguir', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'deja', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /usuarios/:username/seguir.
 * Mount it with `app.route('/', unfollowUser)`.
 */
export const unfollowUser = defineEndpoint(UnfollowUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await desvincular(ctx.user.userId, String(ctx.params['username']), 'sigue');
	return { status: 204 };
});
