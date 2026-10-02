// TYPE: Functional
// ROLE: Endpoint GET /grupos/:slug/membresia (my membership).
// RESPONSIBILITY: Declaring its own contract and reading via the service.
// MAIN OPERATION: getMembership is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { grupoVigenteId, miMembresia } from '../../../modules/grupos/miembros.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session read (session only, no origin),
 * each one reads its own, 200 with the membership (null when none).
 */
export const GetMembershipContract = {
	path: '/grupos/:slug/membresia',
	method: 'GET',
	summary: 'Read my membership in a group.',
	tags: ['grupos'],
	guards: [requerirSesion],
	I: [{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ membresia: v.unknown() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'soy miembro', answers: { membresia: { rol: 'miembro' } }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /grupos/:slug/membresia.
 * Mount it with `app.route('/', getMembership)`.
 */
export const getMembership = defineEndpoint(GetMembershipContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const gid = await grupoVigenteId(String(ctx.params['slug']));
	return { membresia: await miMembresia(gid, ctx.user.userId) };
});
