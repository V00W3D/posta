// TYPE: Functional
// ROLE: Endpoint DELETE /groups/:slug/salir (leave the group).
// RESPONSIBILITY: Declaring its own contract and leaving via the service.
// MAIN OPERATION: leaveGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { leaveGroupMembership } from './group-membership.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * each one leaves on its own (owner hands over first), 200 ok.
 */
export const LeaveGroupContract = {
	path: '/grupos/:slug/salir',
	method: 'DELETE',
	summary: 'Leave a group.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado', 409: 'Dueño sin transferir' },
	examples: [{ title: 'sale miembro', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /groups/:slug/salir.
 * Mount it with `app.route('/', leaveGroup)`.
 */
export const leaveGroup = defineEndpoint(LeaveGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	await leaveGroupMembership(groupId, ctx.user.userId);
	return { ok: true };
});
