// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/seen (author-only viewer list, POST-16).
// RESPONSIBILITY: Declaring its own contract and answering who saw the post.
// MAIN OPERATION: listSeen is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { activePostById } from './feed-rows.ts';
import { viewersOf } from './post-seen.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract: the viewer list is author-only (rest get 403), blocked
 * pairs hide as 404, missing posts are 404 without oracle.
 */
export const ListSeenContract = {
	path: '/postas/:id/seen',
	method: 'GET',
	summary: 'List who saw a posta (author only).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ viewers: v.array(v.string()) }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [
		{
			title: 'author lists viewers',
			answers: { viewers: ['vecino'] },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /postas/:id/seen.
 * Mount it with `app.route('/', listSeen)`.
 */
export const listSeen = defineEndpoint(ListSeenContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const activePost = await activePostById(String(ctx.params['id']));
	if (!activePost) throw new HTTPException(404, { message: 'No encontrado' });
	const { blockedBetween } = await import('../social/blocks.ts');
	if (await blockedBetween(me, activePost.author_id))
		throw new HTTPException(404, { message: 'No encontrado' });
	// Propósito: quién vio lo ve SOLO el autor; el resto recibe 403 (la
	// privacidad se decide acá, no en el cliente).
	if (activePost.author_id !== me) throw new HTTPException(403, { message: 'Prohibido' });
	return { viewers: await viewersOf(String(ctx.params['id'])) };
});
