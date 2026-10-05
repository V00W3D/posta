// TYPE: Functional
// ROLE: Endpoint POST /posts/:id/reaccion (reacts with a closed-list emoji).
// RESPONSIBILITY: Declaring its own contract and reacting via the service.
// MAIN OPERATION: reactPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { isReactionEmoji, REACTION_EMOJIS } from '../../../contracts/reacciones.ts';
import { activePostById, react } from './common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, emoji must be in the
 * closed list (anything else is 400), idempotent (201 new, 200 already
 * reacted), blocked authors hide as 404. No migration: reuses
 * posta_interacciones as `reaccion:<emoji>`, unique per (post, user, emoji).
 */
export const ReactPostContract = {
	path: '/postas/:id/reaccion',
	method: 'POST',
	summary: 'React to a posta with an emoji.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ emoji: v.string() }) }
	],
	O: v.looseObject({ reacted: v.boolean(), emoji: v.string() }),
	outcomes: {
		200: 'Ya reaccionada',
		201: 'Reaccionada',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'react with heart',
			sends: { emoji: '❤️' },
			answers: { reacted: true, emoji: '❤️' },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts/:id/reaccion.
 * Mount it with `app.route('/', reactPost)`.
 */
export const reactPost = defineEndpoint(ReactPostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const emoji = String(ctx.body['emoji']);
	if (!isReactionEmoji(emoji))
		throw new HTTPException(400, { message: `Datos inválidos: emoji vale ${(REACTION_EMOJIS as readonly string[]).join(' ')}` });
	const me = ctx.user.userId;
	const activePost = await activePostById(String(ctx.params['id']));
	if (!activePost) throw new HTTPException(404, { message: 'No encontrado' });
	const { blockedBetween } = await import('../social/common.ts');
	if (activePost.author_id !== me && (await blockedBetween(me, activePost.author_id)))
		throw new HTTPException(404, { message: 'No encontrado' });
	const id = String(ctx.params['id']);
	const created = await react(me, id, emoji);
	return { status: created ? 201 : 200, body: { reacted: true, emoji } };
});
