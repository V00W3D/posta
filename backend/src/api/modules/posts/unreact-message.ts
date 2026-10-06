// TYPE: Functional
// ROLE: Endpoint DELETE /mensajes/:id/reaccion/:emoji (removes a comment reaction).
// RESPONSIBILITY: Declaring its own contract and unreacting via the service.
// MAIN OPERATION: unreactMessage is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { unreactMessage } from './common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, always 204 idempotent,
 * malformed ids are 404 without oracle.
 */
export const UnreactMessageContract = {
	path: '/mensajes/:id/reaccion/:emoji',
	method: 'DELETE',
	summary: 'Remove an emoji reaction from a comment.',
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
 * Ready Hono app answering DELETE /mensajes/:id/reaccion/:emoji.
 * Mount it with `app.route('/', unreactMessage)`.
 */
export const unreactMessageEndpoint = defineEndpoint(UnreactMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await unreactMessage(ctx.user.userId, String(ctx.params['id']), String(ctx.params['emoji']));
	return { status: 204 };
});
