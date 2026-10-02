// TYPE: Functional
// ROLE: Endpoint GET /cuenta/silenciados (own muted list).
// RESPONSIBILITY: Declaring its own contract and listing muted via the service.
// MAIN OPERATION: listMuted is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { silenciadosUsernames } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: own session read, full list, no paging.
 */
export const ListMutedContract = {
	path: '/cuenta/silenciados',
	method: 'GET',
	summary: 'List the users I muted.',
	tags: ['social'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'silenciados', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/silenciados.
 * Mount it with `app.route('/', listMuted)`.
 */
export const listMuted = defineEndpoint(ListMutedContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return silenciadosUsernames(ctx.user.userId);
});
