// TYPE: Functional
// ROLE: Endpoint PATCH /groups/:slug (owner or admin edits).
// RESPONSIBILITY: Declaring its own contract and editing via the service.
// MAIN OPERATION: updateGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { editGroup, groupIdBySlug, publicGroup, canEditGroup } from './group-crud.ts';
import { isAdmin } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * slug param plus partial body, 200 with the updated card.
 */
export const UpdateGroupContract = {
	path: '/grupos/:slug',
	method: 'PATCH',
	summary: 'Edit a group (owner or admin).',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ slug: SlugParam }) },
		{ from: 'body', schema: v.object({ nombre: v.optional(v.unknown()), bio: v.optional(v.unknown(), undefined), foto_url: v.optional(v.unknown(), undefined), visibilidad: v.optional(v.unknown(), undefined) }) }
	],
	O: v.looseObject({ slug: v.string() }),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'cambia nombre', sends: { nombre: 'Vecinos unidos' }, answers: { slug: 'vecinos' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /groups/:slug.
 * Mount it with `app.route('/', updateGroup)`.
 */
export const updateGroup = defineEndpoint(UpdateGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const slug = String(ctx.params['slug']);
	const groupId = await groupIdBySlug(slug);
	if (!groupId) throw new HTTPException(404, { message: 'No encontrado' });
	if (!(await canEditGroup(ctx.user.userId, groupId, await isAdmin(ctx.user.userId)))) throw new HTTPException(403, { message: 'Prohibido' });
	await editGroup(groupId, ctx.body as { nombre?: string; bio?: string | null; foto_url?: string | null; visibilidad?: string });
	return publicGroup(slug);
});
