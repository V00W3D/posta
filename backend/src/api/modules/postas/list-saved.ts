// TYPE: Functional
// ROLE: Endpoint GET /cuenta/guardados (lists the own saved favorites).
// RESPONSIBILITY: Declaring its own contract and listing via the search service.
// MAIN OPERATION: listSaved is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { buscarPostas } from '../../../modules/postas/services/buscar.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import type { OffsetPage } from '../../contract.ts';

/**
 * The contract removes all doubt: own session read, offset page from the
 * feed caps (def 20, max 50), answers the saved rows with paging headers.
 */
export const ListSavedContract = {
	path: '/cuenta/guardados',
	method: 'GET',
	summary: 'List the own saved postas.',
	tags: ['postas'],
	guards: [requerirSesion],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'my favorites', answers: [{ id: '0f3b2a1e-...' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/guardados.
 * Mount it with `app.route('/', listSaved)`.
 */
export const listSaved = defineEndpoint(ListSavedContract, async (ctx, c) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const { filas, total } = await buscarPostas({ guardadasPor: ctx.user.userId }, ctx.user.userId, page.limit, page.offset);
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return filas;
});
