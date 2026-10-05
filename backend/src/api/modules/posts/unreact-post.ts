// TYPE: Functional
// ROLE: Endpoint DELETE /posts/:id/reaccion/:emoji (removes a reaction).
// RESPONSIBILITY: Declaring its own contract and unreacting via the service.
// MAIN OPERATION: unreactPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { unreact } from './common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, always 204 idempotent,
 * malformed ids are 404 without oracle.
 */
export const UnreactPostContract = {
	path: '/postas/:id/reaccion/:emoji',
	method: 'DELETE',
	summary: 'Remove an emoji reaction.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{
			from: 'params',
			schema: v.object({ id: v.pipe(v.string(), v.uuid()), emoji: v.pipe(v.string(), v.minLength(1)) })
		}
	],
	outcomes: { 204: 'Quitada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'remove reaction', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /posts/:id/reaccion/:emoji.
 * Mount it with `app.route('/', unreactPost)`.
 */
export const unreactPost = defineEndpoint(UnreactPostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await unreact(ctx.user.userId, String(ctx.params['id']), String(ctx.params['emoji']));
	return { status: 204 };
});
