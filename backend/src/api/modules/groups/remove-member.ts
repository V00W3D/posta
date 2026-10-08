// TYPE: Functional
// ROLE: Endpoint DELETE /groups/:slug/miembros/:username (managers remove).
// RESPONSIBILITY: Declaring its own contract and removing via the service.
// MAIN OPERATION: removeMember is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { removeActiveMember } from './group-membership.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * only managers remove, 200 ok.
 */
export const RemoveMemberContract = {
	path: '/grupos/:slug/miembros/:username',
	method: 'DELETE',
	summary: 'Remove a member from the group.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam, username: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'echa gestor', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /groups/:slug/miembros/:username.
 * Mount it with `app.route('/', removeMember)`.
 */
export const removeMember = defineEndpoint(RemoveMemberContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, admin, isManager } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (!isManager && !admin) throw new HTTPException(403, { message: 'Prohibido' });
	await removeActiveMember(groupId, String(ctx.params['username']));
	return { ok: true };
});
