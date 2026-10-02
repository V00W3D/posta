// TYPE: Functional
// ROLE: Endpoints POST /solicitudes/:username/aceptar + POST /me/solicitudes/:username/aceptar.
// RESPONSIBILITY: Declaring both contracts and accepting via the service.
// MAIN OPERATION: acceptRequest (+ acceptRequestAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { aceptarSolicitud } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const AcceptParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write, answers 200 sigue.
 */
export const AcceptRequestContract = {
	path: '/solicitudes/:username/aceptar',
	method: 'POST',
	summary: 'Accept a pending follow request.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: AcceptParams }],
	O: v.unknown(),
	outcomes: { 200: 'Aceptada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'acepta', answers: { estado: 'sigue' }, code: 200 }]
} satisfies Contract;

/** Same accept under the card canonical alias path. */
export const AcceptRequestAliasContract = {
	...AcceptRequestContract,
	path: '/me/solicitudes/:username/aceptar',
	summary: 'Accept a pending follow request (alias).'
} satisfies Contract;

/**
 * Ready Hono app answering POST /solicitudes/:username/aceptar.
 * Mount it with `app.route('/', acceptRequest)`.
 */
export const acceptRequest = defineEndpoint(AcceptRequestContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await aceptarSolicitud(ctx.user.userId, String(ctx.params['username']));
	return { estado: 'sigue' };
});

/**
 * Ready Hono app answering POST /me/solicitudes/:username/aceptar.
 * Mount it with `app.route('/', acceptRequestAlias)`.
 */
export const acceptRequestAlias = defineEndpoint(AcceptRequestAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await aceptarSolicitud(ctx.user.userId, String(ctx.params['username']));
	return { estado: 'sigue' };
});
