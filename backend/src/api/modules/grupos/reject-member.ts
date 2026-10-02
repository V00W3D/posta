// TYPE: Functional
// ROLE: Endpoint POST /grupos/:slug/rechazar (reject request or invite).
// RESPONSIBILITY: Declaring its own contract and rejecting via the service.
// MAIN OPERATION: rejectMember is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { rechazarMiembro } from '../../../modules/grupos/miembros.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * optional username (managers reject others, each rejects own), 200 ok.
 */
export const RejectMemberContract = {
	path: '/grupos/:slug/rechazar',
	method: 'POST',
	summary: 'Reject a join request or invitation.',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) },
		{ from: 'body', schema: v.object({ username: v.optional(v.pipe(v.string(), v.minLength(1))) }) }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'rechaza propia', sends: {}, answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /grupos/:slug/rechazar.
 * Mount it with `app.route('/', rejectMember)`.
 */
export const rejectMember = defineEndpoint(RejectMemberContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { gid, admin, gestor } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	const username = (ctx.body['username'] as string | undefined)?.trim() || undefined;
	await rechazarMiembro(gid, ctx.user.userId, username, gestor || admin);
	return { ok: true };
});
