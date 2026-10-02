// TYPE: Functional
// ROLE: Endpoint POST /grupos/:slug/miembros (join or request, card alias).
// RESPONSIBILITY: Declaring its own contract and joining via the service.
// MAIN OPERATION: joinGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { unirseGrupo } from '../../../modules/grupos/miembros.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * public groups join at once (200 when already in, 201 new), private ask.
 */
export const JoinGroupContract = {
	path: '/grupos/:slug/miembros',
	method: 'POST',
	summary: 'Join a group (public) or ask (private).',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ ok: v.boolean(), estado: v.string() }),
	outcomes: { 200: 'Ya dentro', 201: 'Dentro o solicitado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'unirse a público', answers: { ok: true, estado: 'activo' }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /grupos/:slug/miembros.
 * Mount it with `app.route('/', joinGroup)`.
 */
export const joinGroup = defineEndpoint(JoinGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { gid, visibilidad } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	const r = await unirseGrupo(gid, ctx.user.userId, visibilidad);
	return { status: r.ya ? 200 : 201, body: { ok: true, estado: r.estado } };
});
