// TYPE: Functional
// ROLE: Endpoint GET /cuenta/bloqueados (own blocked list).
// RESPONSIBILITY: Declaring its own contract and listing blocked via the service.
// MAIN OPERATION: listBlocked is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { bloqueadosDe } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: own session read, full list, no paging.
 */
export const ListBlockedContract = {
	path: '/cuenta/bloqueados',
	method: 'GET',
	summary: 'List the users I blocked.',
	tags: ['social'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'bloqueados', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/bloqueados.
 * Mount it with `app.route('/', listBlocked)`.
 */
export const listBlocked = defineEndpoint(ListBlockedContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return bloqueadosDe(ctx.user.userId);
});
