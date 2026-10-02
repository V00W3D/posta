// TYPE: Functional
// ROLE: Endpoints GET /solicitudes + GET /me/solicitudes (own pending requests).
// RESPONSIBILITY: Declaring both contracts and listing requests via the service.
// MAIN OPERATION: listRequests (+ listRequestsAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { solicitudesRecibidas } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: own session read, accepted state
 * plus the pending usernames.
 */
export const ListRequestsContract = {
	path: '/solicitudes',
	method: 'GET',
	summary: 'List my pending follow requests.',
	tags: ['social'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'solicitudes', answers: { estado: 'aceptado', pendientes: [] }, code: 200 }]
} satisfies Contract;

/** Same list under the card canonical alias path. */
export const ListRequestsAliasContract = {
	...ListRequestsContract,
	path: '/me/solicitudes',
	summary: 'List my pending follow requests (alias).'
} satisfies Contract;

/**
 * Shared read: accepted state plus the pending usernames.
 * The endpoint only declares the door; the service owns the list.
 */
export const runListRequests = async (userId: string): Promise<{ estado: string; pendientes: unknown }> => ({
	estado: 'aceptado',
	pendientes: await solicitudesRecibidas(userId)
});

/**
 * Ready Hono app answering GET /solicitudes.
 * Mount it with `app.route('/', listRequests)`.
 */
export const listRequests = defineEndpoint(ListRequestsContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runListRequests(ctx.user.userId);
});

/**
 * Ready Hono app answering GET /me/solicitudes.
 * Mount it with `app.route('/', listRequestsAlias)`.
 */
export const listRequestsAlias = defineEndpoint(ListRequestsAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runListRequests(ctx.user.userId);
});
