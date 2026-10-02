// TYPE: Functional
// ROLE: Endpoints POST /solicitudes/:username/rechazar + POST /me/solicitudes/:username/rechazar.
// RESPONSIBILITY: Declaring both contracts and rejecting via the service.
// MAIN OPERATION: rejectRequest (+ rejectRequestAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { rechazarSolicitud } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const RejectParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const RejectRequestContract = {
	path: '/solicitudes/:username/rechazar',
	method: 'POST',
	summary: 'Reject a pending follow request.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: RejectParams }],
	outcomes: { 204: 'Rechazada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'rechaza', answers: null, code: 204 }]
} satisfies Contract;

/** Same reject under the card canonical alias path. */
export const RejectRequestAliasContract = {
	...RejectRequestContract,
	path: '/me/solicitudes/:username/rechazar',
	summary: 'Reject a pending follow request (alias).'
} satisfies Contract;

/**
 * Ready Hono app answering POST /solicitudes/:username/rechazar.
 * Mount it with `app.route('/', rejectRequest)`.
 */
export const rejectRequest = defineEndpoint(RejectRequestContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await rechazarSolicitud(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});

/**
 * Ready Hono app answering POST /me/solicitudes/:username/rechazar.
 * Mount it with `app.route('/', rejectRequestAlias)`.
 */
export const rejectRequestAlias = defineEndpoint(RejectRequestAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await rechazarSolicitud(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});
