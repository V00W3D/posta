// TYPE: Functional
// ROLE: Endpoint GET /grupos/mios (mis grupos activos).
// RESPONSIBILITY: Declaring its own contract and listing memberships via the service.
// MAIN OPERATION: listMyGroups is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requireSession } from '../../middleware/auth.ts';
import { orm } from '../../../db.ts';
import { groups, groupMembers } from '../../../schema/groups.ts';
import { and, eq } from 'drizzle-orm';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session read, returns active
 * memberships (slug + nombre + foto) for the group audience picker.
 */
export const ListMyGroupsContract = {
	path: '/grupos/mios',
	method: 'GET',
	summary: 'List my active groups.',
	tags: ['groups'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'mis grupos', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /grupos/mios.
 * Mount it with `app.route('/', listMyGroups)`.
 */
export const listMyGroups = defineEndpoint(ListMyGroupsContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const rows = await orm()
		.select({ slug: groups.slug, nombre: groups.name, foto: groups.photoUrl })
		.from(groupMembers)
		.innerJoin(groups, eq(groups.id, groupMembers.groupId))
		.where(and(eq(groupMembers.userId, ctx.user.userId), eq(groupMembers.status, 'activo'), eq(groups.deleted, false)));
	return rows;
});
