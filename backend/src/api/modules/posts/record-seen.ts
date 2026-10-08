// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/seen (records a dwell-backed view, POST-16).
// RESPONSIBILITY: Declaring its own contract and recording the view via the service.
// MAIN OPERATION: recordSeen is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { activePostById } from './feed-rows.ts';
import { markSeen } from './post-seen.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract: session write, idempotent (201/200), author never records
 * self, blocked authors hide as 404. Reuses posta_interacciones as `visto`.
 */
export const RecordSeenContract = {
	path: '/postas/:id/seen',
	method: 'POST',
	summary: 'Record that I saw a posta (author sees who).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ seen: v.boolean() }),
	outcomes: {
		200: 'Ya vista',
		201: 'Vista',
		401: 'Sin sesión',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'mark as seen',
			sends: {},
			answers: { seen: true },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /postas/:id/seen.
 * Mount it with `app.route('/', recordSeen)`.
 */
export const recordSeen = defineEndpoint(RecordSeenContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const activePost = await activePostById(String(ctx.params['id']));
	if (!activePost) throw new HTTPException(404, { message: 'No encontrado' });
	if (activePost.author_id === me) return { status: 200, body: { seen: false } };
	const { blockedBetween } = await import('../social/blocks.ts');
	if (await blockedBetween(me, activePost.author_id))
		throw new HTTPException(404, { message: 'No encontrado' });
	const id = String(ctx.params['id']);
	const created = await markSeen(me, id);
	return { status: created ? 201 : 200, body: { seen: created } };
});
