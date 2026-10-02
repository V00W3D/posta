// TYPE: Functional
// ROLE: Endpoint GET /mensajes (own inbox with date cursor).
// RESPONSIBILITY: Declaring its own contract and listing the inbox via the service.
// MAIN OPERATION: listInbox is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { listaBandeja } from '../../../modules/social/directos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const InboxQuery = v.object({
	antes: v.optional(v.string(), undefined),
	limit: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'limit no es entero')), undefined)
});

/**
 * The contract removes all doubt: own session read, date cursor
 * (`antes`) with limit 20, no total (the client follows the cursor).
 */
export const ListInboxContract = {
	path: '/mensajes',
	method: 'GET',
	summary: 'List my direct inbox.',
	tags: ['social'],
	guards: [requerirSesion],
	I: [{ from: 'query', schema: InboxQuery }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'bandeja', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mensajes.
 * Mount it with `app.route('/', listInbox)`.
 */
export const listInbox = defineEndpoint(ListInboxContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const antes = ctx.query['antes'] === undefined ? null : String(ctx.query['antes']);
	const limit = ctx.query['limit'] === undefined ? 20 : Number(ctx.query['limit']) || 20;
	return listaBandeja(ctx.user.userId, limit, antes);
});
