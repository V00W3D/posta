// TYPE: Functional
// ROLE: Endpoint GET /mensajes/:id/reacciones (aggregate counts, privileged who).
// RESPONSIBILITY: Declaring its own contract and answering counts publicly.
// MAIN OPERATION: listMessageReactions is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { optionalUser } from '../../middleware/auth.ts';
import { countsMessage, messageVisible, mineMessage } from './message-react.ts';
import { postDetailById } from './feed-rows.ts';
import { orm } from '../../../db.ts';
import { and, eq } from 'drizzle-orm';
import { messageReactions } from '../../../schema/social.ts';
import { users } from '../../../schema/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { siteAdmin } from '../../authz.ts';

/** Contrato: conteos públicos, `my_reactions` con sesión, `reactors` solo isAuthor del post o admin (resto 403). */
export const ListMessageReactionsContract = {
	path: '/mensajes/:id/reacciones',
	method: 'GET',
	summary: 'Aggregate emoji counts for a comment; who-reacted only for the post author or admin.',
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
 * Ready Hono app answering GET /mensajes/:id/reacciones.
 * Mount it with `app.route('/', listMessageReactions)`.
 */
export const listMessageReactions = defineEndpoint(ListMessageReactionsContract, async (ctx, c) => {
	const id = String(ctx.params['id']);
	const m = await messageVisible(id);
	if (!m) throw new HTTPException(404, { message: 'No encontrado' });
	const me = await optionalUser(c);
	const vid = me?.userId ?? null;
	const [counts, myReacts] = await Promise.all([
		countsMessage(id),
		vid ? mineMessage(vid, id) : Promise.resolve([] as string[])
	]);
	const body: Record<string, unknown> = { counts, my_reactions: vid ? myReacts : [] };
	// Propósito: quién reaccionó lo ven SOLO el autor del post o un admin;
	// el resto pide detalle y recibe 403 (la privacidad se decide acá, no en el cliente).
	if (ctx.query['detalle'] === 'reactors') {
		let isAuthor = false;
		if (vid && m.contextType === 'posta') {
			const r = await postDetailById(m.contextId);
			isAuthor = !!r && r.author_id === vid;
		}
		const admin = vid ? await siteAdmin(vid) : false;
		if (!vid || (!isAuthor && !admin)) throw new HTTPException(403, { message: 'Prohibido' });
		const rows = await orm()
			.select({ emoji: messageReactions.emoji, username: users.username, createdAt: messageReactions.createdAt })
			.from(messageReactions)
			.innerJoin(users, eq(users.id, messageReactions.userId))
			.where(eq(messageReactions.messageId, id));
		const reactors: Record<string, { username: string; created_at: string }[]> = {};
		for (const f of rows) {
			(reactors[f.emoji] ??= []).push({
				username: f.username,
				created_at: f.createdAt instanceof Date ? f.createdAt.toISOString() : String(f.createdAt)
			});
		}
		for (const k of Object.keys(reactors)) reactors[k]!.sort((x, y) => (x.created_at < y.created_at ? -1 : 1));
		body['reactors'] = reactors;
	}
	return body;
});
