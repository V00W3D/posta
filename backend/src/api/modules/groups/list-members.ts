// TYPE: Functional
// ROLE: Endpoint GET /groups/:slug/miembros (managers list members).
// RESPONSIBILITY: Declaring its own contract and listing via the service.
// MAIN OPERATION: listMembers is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requireSession } from '../../middleware/auth.ts';
import { listGroupMembers } from './group-membership.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session read (session only, no origin),
 * only managers list, 200 with the roster.
 */
export const ListMembersContract = {
	path: '/grupos/:slug/miembros',
	method: 'GET',
	summary: 'List the members of a group.',
	tags: ['groups'],
	guards: [requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.array(v.looseObject({ username: v.string() })),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'lista gestores', answers: [{ username: 'juan' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /groups/:slug/miembros.
 * Mount it with `app.route('/', listMembers)`.
 */
export const listMembers = defineEndpoint(ListMembersContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, admin, isManager } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (!isManager && !admin) throw new HTTPException(403, { message: 'Prohibido' });
	return listGroupMembers(groupId);
});
