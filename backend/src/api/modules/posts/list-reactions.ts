// TYPE: Functional
// ROLE: Endpoint GET /posts/:id/reacciones (aggregate counts, author-only who).
// RESPONSIBILITY: Declaring its own contract and answering counts publicly.
// MAIN OPERATION: listReactions is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { optionalUser } from '../../middleware/auth.ts';
import { postDetailById } from './feed-rows.ts';
import { reactCounts, mineReacts, reactorsOf } from './post-react.ts';
import { hasRole } from './message-react.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** Contrato: conteos públicos, `my_reactions` con sesión, `reactors` solo isAuthor o admin (resto 403). */
export const ListReactionsContract = {
	path: '/postas/:id/reacciones',
	method: 'GET',
	summary: 'Aggregate emoji counts; who-reacted only for the author.',
	tags: ['posts'],
	guards: [],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: v.object({ detalle: v.optional(v.string()) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [
		{
			title: 'aggregate counts',
			answers: { counts: { '❤️': 2 }, my_reactions: [] },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts/:id/reacciones.
 * Mount it with `app.route('/', listReactions)`.
 */
export const listReactions = defineEndpoint(ListReactionsContract, async (ctx, c) => {
	const id = String(ctx.params['id']);
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const me = await optionalUser(c);
	const vid = me?.userId ?? null;
	const [counts, myReacts] = await Promise.all([
		reactCounts([id]),
		vid ? mineReacts(vid, [id]) : Promise.resolve({} as Record<string, string[]>)
	]);
	const body: Record<string, unknown> = {
		counts: counts[id] ?? {},
		my_reactions: vid ? (myReacts[id] ?? []) : []
	};
	// Propósito: quién reaccionó lo ven SOLO el autor o un admin; el resto pide
	// detalle y recibe 403 (la privacidad se decide acá, no en el cliente).
	if (ctx.query['detalle'] === 'reactors') {
		const admin = vid ? await hasRole(vid, 'admin') : false;
		if (!vid || (vid !== r.author_id && !admin)) throw new HTTPException(403, { message: 'Prohibido' });
		body['reactors'] = await reactorsOf(id);
	}
	return body;
});
