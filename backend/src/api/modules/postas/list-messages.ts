// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/mensajes (paginated chat, needs session).
// RESPONSIBILITY: Declaring its own contract and listing the chat newest-last.
// MAIN OPERATION: listMessages is a ready Hono app answering the contract.

import * as v from 'valibot';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { listarMensajes } from '../../../modules/postas/services/mensajes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import type { OffsetPage } from '../../contract.ts';

/**
 * The contract removes all doubt: session read, offset page from the feed
 * caps (def 20, max 50), answers the message array with the paging headers.
 */
export const ListMessagesContract = {
	path: '/postas/:id/mensajes',
	method: 'GET',
	summary: 'List the chat messages of a posta.',
	tags: ['postas'],
	guards: [requerirSesion],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'chat page', answers: [{ id: '0f3b2a1e-...' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /postas/:id/mensajes.
 * Mount it with `app.route('/', listMessages)`.
 */
export const listMessages = defineEndpoint(ListMessagesContract, async (ctx, c) => {
	const page = ctx.page as OffsetPage;
	const { mensajes, total } = await listarMensajes(String(ctx.params['id']), ctx.user?.userId ?? null, {
		limit: page.limit,
		offset: page.offset
	});
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return mensajes;
});
