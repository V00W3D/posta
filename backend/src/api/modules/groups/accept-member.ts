// TYPE: Functional
// ROLE: Endpoint POST /groups/:slug/aceptar (accept request or invite).
// RESPONSIBILITY: Declaring its own contract and accepting via the service.
// MAIN OPERATION: acceptMember is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { acceptGroupMember } from './group-membership.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * optional username (managers accept others, each accepts own), 200 ok.
 */
export const AcceptMemberContract = {
	path: '/grupos/:slug/aceptar',
	method: 'POST',
	summary: 'Accept a join request or invitation.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) },
		{ from: 'body', schema: v.object({ username: v.optional(v.pipe(v.string(), v.minLength(1))) }) }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'acepta propia', sends: {}, answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups/:slug/aceptar.
 * Mount it with `app.route('/', acceptMember)`.
 */
export const acceptMember = defineEndpoint(AcceptMemberContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, admin, isManager } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	const username = (ctx.body['username'] as string | undefined)?.trim() || undefined;
	await acceptGroupMember(groupId, ctx.user.userId, username, isManager || admin);
	return { ok: true };
});
