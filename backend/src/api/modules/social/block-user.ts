// TYPE: Functional
// ROLE: Endpoint POST /usuarios/:username/bloquear (block).
// RESPONSIBILITY: Declaring its own contract and blocking via the service.
// MAIN OPERATION: blockUser is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { bloquear } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, answers 200 blocked.
 */
export const BlockUserContract = {
	path: '/usuarios/:username/bloquear',
	method: 'POST',
	summary: 'Block a user.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'Bloqueado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'bloquea', answers: { estado: 'bloqueado' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/bloquear.
 * Mount it with `app.route('/', blockUser)`.
 */
export const blockUser = defineEndpoint(BlockUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await bloquear(ctx.user.userId, String(ctx.params['username']));
	return { estado: 'bloqueado' };
});
