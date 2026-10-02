// TYPE: Functional
// ROLE: Endpoint DELETE /grupos/:slug (only the owner closes it).
// RESPONSIBILITY: Declaring its own contract and closing via the service.
// MAIN OPERATION: deleteGroup is a ready Hono app answering the contract.

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { grupoMiembros } from '../../../schema.ts';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { bajaGrupo, grupoIdPorSlug } from '../../../modules/grupos/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * only the owner closes (admin cannot), 200 with ok.
 */
export const DeleteGroupContract = {
	path: '/grupos/:slug',
	method: 'DELETE',
	summary: 'Close a group (owner only).',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'baja del dueño', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /grupos/:slug.
 * Mount it with `app.route('/', deleteGroup)`.
 */
export const deleteGroup = defineEndpoint(DeleteGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const gid = await grupoIdPorSlug(String(ctx.params['slug']));
	if (!gid) throw new HTTPException(404, { message: 'No encontrado' });
	// Solo el dueño da de baja (el admin no); editar sí admite admin.
	const m = await orm().select({ rol: grupoMiembros.rol }).from(grupoMiembros).where(and(eq(grupoMiembros.grupoId, gid), eq(grupoMiembros.userId, ctx.user.userId), eq(grupoMiembros.estado, 'activo'))).limit(1);
	if (m[0]?.rol !== 'owner') throw new HTTPException(403, { message: 'Prohibido' });
	await bajaGrupo(gid);
	return { ok: true };
});
