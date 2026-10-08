// TYPE: Functional
// ROLE: Endpoint POST /groups/:slug/miembros (join or request, card alias).
// RESPONSIBILITY: Declaring its own contract and joining via the service.
// MAIN OPERATION: joinGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { joinGroupMember } from './group-membership.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * public groups join at once (200 when already in, 201 new), private ask.
 */
export const JoinGroupContract = {
	path: '/grupos/:slug/miembros',
	method: 'POST',
	summary: 'Join a group (public) or ask (private).',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean(), estado: v.string() }),
	outcomes: { 200: 'Ya dentro', 201: 'Dentro o solicitado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'unirse a público', answers: { ok: true, estado: 'activo' }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups/:slug/miembros.
 * Mount it with `app.route('/', joinGroup)`.
 */
export const joinGroup = defineEndpoint(JoinGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, visibilidad } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	const r = await joinGroupMember(groupId, ctx.user.userId, visibilidad);
	return { status: r.already ? 200 : 201, body: { ok: true, estado: r.estado } };
});
