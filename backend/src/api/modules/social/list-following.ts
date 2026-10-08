// TYPE: Functional
// ROLE: Endpoint GET /usuarios/:username/seguidos (following page).
// RESPONSIBILITY: Declaring its own contract and paging following via the service.
// MAIN OPERATION: listFollowing is a ready Hono app answering the contract.

import * as v from 'valibot';
import { UsernameSchema } from '../../../contracts/index.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { countNetwork, listNetwork } from './network.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract, OffsetPage } from '../../contract.ts';

/**
 * The contract removes all doubt: public read, offset page from the
 * feed caps (def 20, max 50), answers the row array with
 * X-Total-Count/X-Has-More headers like the legacy paged().
 */
/** Símbolo exportado `ListFollowingContract`. */
export const ListFollowingContract = {
	path: '/usuarios/:username/seguidos',
	method: 'GET',
	summary: 'List the users someone follows.',
	tags: ['social'],
	guards: [],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'seguidos', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/seguidos.
 * Mount it with `app.route('/', listFollowing)`.
 */
export const listFollowing = defineEndpoint(ListFollowingContract, async (ctx, c) => {
	// Lectura pública: sin sesión el servicio aplica la vista neutra.
	const page = ctx.page as OffsetPage;
	let visor: string | null = null;
	try {
		visor = (await optionalUser(c))?.userId ?? null;
	} catch {
		visor = null;
	}
	const rows = await listNetwork(String(ctx.params['username']), 'seguidos', visor, page.limit, page.offset);
	const cont = await countNetwork(String(ctx.params['username']), visor);
	// Mismos headers que el paginado() viejo: total más si queda más.
	c.header('X-Total-Count', String(cont.seguidos));
	c.header('X-Has-More', String(page.offset + page.limit < Number(cont.seguidos)));
	return rows;
});
