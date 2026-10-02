// TYPE: Functional
// ROLE: Endpoint DELETE /grupos/:slug/miembros/:username (managers remove).
// RESPONSIBILITY: Declaring its own contract and removing via the service.
// MAIN OPERATION: removeMember is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { quitarMiembro } from '../../../modules/grupos/miembros.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * only managers remove, 200 ok.
 */
export const RemoveMemberContract = {
	path: '/grupos/:slug/miembros/:username',
	method: 'DELETE',
	summary: 'Remove a member from the group.',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)), username: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'echa gestor', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /grupos/:slug/miembros/:username.
 * Mount it with `app.route('/', removeMember)`.
 */
export const removeMember = defineEndpoint(RemoveMemberContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { gid, admin, gestor } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (!gestor && !admin) throw new HTTPException(403, { message: 'Prohibido' });
	await quitarMiembro(gid, String(ctx.params['username']));
	return { ok: true };
});
