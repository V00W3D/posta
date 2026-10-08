// TYPE: Functional
// ROLE: Endpoint DELETE /groups/:slug (only the owner closes it).
// RESPONSIBILITY: Declaring its own contract and closing via the service.
// MAIN OPERATION: deleteGroup is a ready Hono app answering the contract.

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { groupMembers } from '../../../schema/groups.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { deactivateGroup, groupIdBySlug } from './group-crud.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * only the owner closes (admin cannot), 200 with ok.
 */
export const DeleteGroupContract = {
	path: '/grupos/:slug',
	method: 'DELETE',
	summary: 'Close a group (owner only).',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'baja del dueño', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /groups/:slug.
 * Mount it with `app.route('/', deleteGroup)`.
 */
export const deleteGroup = defineEndpoint(DeleteGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const groupId = await groupIdBySlug(String(ctx.params['slug']));
	if (!groupId) throw new HTTPException(404, { message: 'No encontrado' });
	// Solo el dueño da de baja (el admin no); editar sí admite admin.
	const m = await orm().select({ rol: groupMembers.role }).from(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, ctx.user.userId), eq(groupMembers.status, 'activo'))).limit(1);
	if (m[0]?.rol !== 'owner') throw new HTTPException(403, { message: 'Prohibido' });
	await deactivateGroup(groupId);
	return { ok: true };
});
