// TYPE: Functional
// ROLE: Endpoint PATCH /grupos/:slug/miembros/:username (managers change role).
// RESPONSIBILITY: Declaring its own contract and changing via the service.
// MAIN OPERATION: changeRole is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { cambiarRol } from '../../../modules/grupos/miembros.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * only managers change roles (owner grants owner), 200 ok.
 */
export const ChangeRoleContract = {
	path: '/grupos/:slug/miembros/:username',
	method: 'PATCH',
	summary: 'Change the role of a member.',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)), username: v.pipe(v.string(), v.minLength(1)) }) },
		{ from: 'body', schema: v.object({ rol: v.picklist(['owner', 'admin', 'miembro']) }) }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'hace admin', sends: { rol: 'admin' }, answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /grupos/:slug/miembros/:username.
 * Mount it with `app.route('/', changeRole)`.
 */
export const changeRole = defineEndpoint(ChangeRoleContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { gid, admin, gestor, propio } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (!gestor && !admin) throw new HTTPException(403, { message: 'Prohibido' });
	await cambiarRol(gid, ctx.user.userId, String(ctx.params['username']), ctx.body['rol'] as 'owner' | 'admin' | 'miembro', propio?.rol === 'owner' || admin);
	return { ok: true };
});
