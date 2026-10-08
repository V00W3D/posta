// TYPE: Functional
// ROLE: Endpoint GET /posts (active board with offset pagination).
// RESPONSIBILITY: Declaring its own contract and listing the active board.
// MAIN OPERATION: listPosts is a ready Hono app answering the contract.

import * as v from 'valibot';
import { listPostsPage } from './feed-search.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import type { OffsetPage } from '../../contract.ts';

/**
 * The contract removes all doubt: public board, offset page from the
 * cartelera caps (def 100, max 200), answers the row array with
 * X-Total-Count/X-Has-More headers set by the function.
 */
/** Símbolo exportado `ListPostsContract`. */
export const ListPostsContract = {
	path: '/postas',
	method: 'GET',
	summary: 'List the active posta board.',
	tags: ['posts'],
	guards: [],
	page: { kind: 'offset', def: 100, max: 200 },
	I: [],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'first board page',
			answers: [{ id: '0f3b2a1e-...' }],
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts.
 * Mount it with `app.route('/', listPosts)`.
 */
export const listPosts = defineEndpoint(ListPostsContract, async (ctx, c) => {
	// Optional caller: the board is public, the service personalizes when known.
	const page = ctx.page as OffsetPage;
	const me = await optionalUser(c);
	const { rows, total } = await listPostsPage(page.limit, page.offset, me?.userId ?? null);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});
