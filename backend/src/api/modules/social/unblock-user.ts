// TYPE: Functional
// ROLE: Endpoint DELETE /usuarios/:username/bloquear (unblock).
// RESPONSIBILITY: Declaring its own contract and unblocking via the service.
// MAIN OPERATION: unblockUser is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { desbloquear } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const UnblockUserContract = {
	path: '/usuarios/:username/bloquear',
	method: 'DELETE',
	summary: 'Unblock a user.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	outcomes: { 204: 'Desbloqueado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'desbloquea', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /usuarios/:username/bloquear.
 * Mount it with `app.route('/', unblockUser)`.
 */
export const unblockUser = defineEndpoint(UnblockUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await desbloquear(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});
