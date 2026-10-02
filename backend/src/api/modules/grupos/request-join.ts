// TYPE: Functional
// ROLE: Endpoint POST /grupos/:slug/solicitar (ask to join).
// RESPONSIBILITY: Declaring its own contract and requesting via the service.
// MAIN OPERATION: requestJoin is a ready Hono app answering the contract.

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { grupoMiembros, grupos } from '../../../schema.ts';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { solicitarEntrar } from '../../../modules/grupos/miembros.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * slug param, 201 with ok (managers get notified).
 */
export const RequestJoinContract = {
	path: '/grupos/:slug/solicitar',
	method: 'POST',
	summary: 'Ask to join a group.',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 201: 'Solicitado', 401: 'Sin sesión', 404: 'No encontrado', 409: 'Ya miembro' },
	examples: [{ title: 'solicitud', answers: { ok: true }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /grupos/:slug/solicitar.
 * Mount it with `app.route('/', requestJoin)`.
 */
export const requestJoin = defineEndpoint(RequestJoinContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const slug = String(ctx.params['slug']);
	const { gid } = await groupContext(slug, ctx.user.userId);
	await solicitarEntrar(gid, ctx.user.userId);
	try {
		const { notificar } = await import('../../../modules/social/notificaciones.ts');
		const g = await orm().select({ slug: grupos.slug }).from(grupos).where(eq(grupos.id, gid)).limit(1);
		const gest = await orm().select({ userId: grupoMiembros.userId, rol: grupoMiembros.rol }).from(grupoMiembros).where(and(eq(grupoMiembros.grupoId, gid), eq(grupoMiembros.estado, 'activo')));
		for (const m of gest) {
			if (!['owner', 'admin'].includes(m.rol)) continue;
			await notificar({ destinatario: m.userId, tipo: 'solicitud_grupo', actor: ctx.user.userId, objetoTipo: 'grupo', objetoId: g[0]?.slug ?? gid, agrupaClave: `solicitud:${gid}` });
		}
	} catch { /* la solicitud ya quedó */ }
	return { status: 201, body: { ok: true } };
});
