// TYPE: Functional
// ROLE: Endpoint GET /posts/:id/mensajes (public read for visible postas).
// RESPONSIBILITY: Declaring its own contract and listing the chat newest-last.
// MAIN OPERATION: listMessages is a ready Hono app answering the contract.

import * as v from 'valibot';
import { optionalUser } from '../../middleware/auth.ts';
import { listMessageRows } from './message-rows.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import type { OffsetPage } from '../../contract.ts';

/**
 * The contract removes all doubt: public read (no guards), offset page from
 * the feed caps (def 20, max 50), answers the message array with the paging
 * headers. Private or blocked postas answer the same 404 as the public
 * detail (no oracle); writing still needs session (POST keeps its guard).
 */
/** Símbolo exportado `ListMessagesContract`. */
export const ListMessagesContract = {
	path: '/postas/:id/mensajes',
	method: 'GET',
	summary: 'List the chat messages of a posta.',
	tags: ['posts'],
	guards: [],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'chat page', answers: [{ id: '0f3b2a1e-...' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts/:id/mensajes.
 * Mount it with `app.route('/', listMessages)`.
 */
export const listMessages = defineEndpoint(ListMessagesContract, async (ctx, c) => {
	const page = ctx.page as OffsetPage;
	const me = await optionalUser(c);
	const { mensajes, total } = await listMessageRows(String(ctx.params['id']), me?.userId ?? null, {
		limit: page.limit,
		offset: page.offset
	});
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return mensajes;
});
