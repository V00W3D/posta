// TYPE: Functional
// ROLE: Endpoints POST /grupos/:slug/invitar + /invitaciones (same invite).
// RESPONSIBILITY: Declaring both contracts and inviting via the service.
// MAIN OPERATION: inviteMember (+ inviteMemberAlias) are ready Hono apps.

import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { invitarMiembro } from '../../../modules/grupos/miembros.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const InviteBody = v.object({ username: v.pipe(v.string(), v.minLength(1)) });
const InviteParams = v.object({ slug: v.pipe(v.string(), v.minLength(1)) });

/**
 * The contract removes all doubt: session write (origin + session),
 * only managers invite, 201 with ok (invited gets notified).
 */
export const InviteMemberContract = {
	path: '/grupos/:slug/invitar',
	method: 'POST',
	summary: 'Invite a user to the group.',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{ from: 'params', schema: InviteParams },
		{ from: 'body', schema: InviteBody }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 201: 'Invitado', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'invita gestor', sends: { username: 'juan' }, answers: { ok: true }, code: 201 }]
} satisfies Contract;

/** Same invite under the legacy alias path. */
export const InviteMemberAliasContract = {
	...InviteMemberContract,
	path: '/grupos/:slug/invitaciones',
	summary: 'Invite a user to the group (alias).'
} satisfies Contract;

/**
 * Shared invite: managers only, then notify the invited user.
 * The endpoint only declares the door; the service owns the rules.
 */
export const runInvite = async (slug: string, actorId: string, rawUsername: string): Promise<{ ok: boolean }> => {
	const { gid, admin, gestor } = await groupContext(slug, actorId);
	if (!gestor && !admin) throw new HTTPException(403, { message: 'Prohibido' });
	const username = rawUsername.trim();
	await invitarMiembro(gid, username, actorId);
	try {
		const { notificar } = await import('../../../modules/social/notificaciones.ts');
		const f = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
		if (f[0]) await notificar({ destinatario: f[0].id, tipo: 'invitacion_grupo', actor: actorId, objetoTipo: 'grupo', objetoId: slug, agrupaClave: `invitacion:${gid}:${f[0].id}` });
	} catch { /* la invitación ya quedó */ }
	return { ok: true };
};

/**
 * Ready Hono app answering POST /grupos/:slug/invitar.
 * Mount it with `app.route('/', inviteMember)`.
 */
export const inviteMember = defineEndpoint(InviteMemberContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await runInvite(String(ctx.params['slug']), ctx.user.userId, String(ctx.body['username']));
	return { status: 201, body: out };
});

/**
 * Ready Hono app answering POST /grupos/:slug/invitaciones.
 * Mount it with `app.route('/', inviteMemberAlias)`.
 */
export const inviteMemberAlias = defineEndpoint(InviteMemberAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await runInvite(String(ctx.params['slug']), ctx.user.userId, String(ctx.body['username']));
	return { status: 201, body: out };
});
