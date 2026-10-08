// TYPE: Functional
// ROLE: Endpoint POST /groups/:slug/solicitar (ask to join).
// RESPONSIBILITY: Declaring its own contract and requesting via the service.
// MAIN OPERATION: requestJoin is a ready Hono app answering the contract.

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { requestGroupEntry } from './group-membership.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { notify, groupKey } from '../social/notifications-svc.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * slug param, 201 with ok (managers get notified).
 */
export const RequestJoinContract = {
	path: '/grupos/:slug/solicitar',
	method: 'POST',
	summary: 'Ask to join a group.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 201: 'Solicitado', 401: 'Sin sesión', 404: 'No encontrado', 409: 'Ya miembro' },
	examples: [{ title: 'solicitud', answers: { ok: true }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups/:slug/solicitar.
 * Mount it with `app.route('/', requestJoin)`.
 */
export const requestJoin = defineEndpoint(RequestJoinContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const slug = String(ctx.params['slug']);
	const { groupId } = await groupContext(slug, ctx.user.userId);
	await requestGroupEntry(groupId, ctx.user.userId);
	try {
		const g = await orm().select({ slug: groups.slug }).from(groups).where(eq(groups.id, groupId)).limit(1);
		const mgrs = await orm().select({ userId: groupMembers.userId, rol: groupMembers.role }).from(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.status, 'activo')));
		for (const m of mgrs) {
			if (!['owner', 'admin'].includes(m.rol)) continue;
			await notify({ destinatario: m.userId, type: 'solicitud_grupo', actor: ctx.user.userId, objectType: 'grupo', objectId: g[0]?.slug ?? groupId, agrupaKey: groupKey('solicitud', groupId) });
		}
	} catch { /* la solicitud ya quedó */ }
	return { status: 201, body: { ok: true } };
});
