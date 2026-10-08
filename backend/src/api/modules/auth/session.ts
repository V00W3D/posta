// TYPE: Functional
// ROLE: Endpoints POST /logout + GET /auth/me (cierre e identidad de sesión).
// RESPONSIBILITY: Declarar ambos contratos; el cierre revoca la familia y es
// idempotente, la identidad se lee con drizzle directo.
// MAIN OPERATION: logout (+ sessionMe) are ready Hono apps.

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { roles, users } from '../../../schema/auth.ts';
import { log } from '../../../api/telemetry.ts';
import { enforceOrigin, requireSession, clearSessionCookie, rawSessionCookie, ipOf } from '../../middleware/auth.ts';
import { searchRawSession, revokeFamily } from './tokens.ts';
import { LEGAL_VERSION } from '../../../api/modules/legales/index.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * Logout: revokes the session family and clears the cookie.
 * Idempotent by behavior (missing or dead cookie still answers 200).
 */
export const LogoutContract = {
	path: '/logout',
	method: 'POST',
	summary: 'Close the current session.',
	tags: ['auth'],
	idempotent: false, // replay skips Set-Cookie/clear: auth must rerun
	guards: [enforceOrigin],
	I: [],
	O: v.looseObject({ revoked: v.boolean() }),
	outcomes: { 200: 'Sesión cerrada' },
	examples: [{ title: 'salida', answers: { revoked: true }, code: 200 }]
} satisfies Contract;

/**
 * Session identity: who the cookie belongs to, without sensitive fields.
 * Without a session the guard already answered 401.
 */
export const SessionMeContract = {
	path: '/auth/me',
	method: 'GET',
	summary: 'Read the current session identity.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({ user_id: v.string(), username: v.string() }),
	outcomes: { 200: 'Identidad', 401: 'Sin sesión' },
	examples: [
		{
			title: 'identidad',
			answers: { user_id: '0f3b2a1e-...', username: 'juan' },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /logout.
 * Mount it with `app.route('/', logout)`.
 */
export const logout = defineEndpoint(LogoutContract, async (_ctx, c) => {
	// Sin cookie o con sesión muerta igual se responde 200: el cierre no falla.
	const raw = rawSessionCookie(c);
	if (raw) {
		try {
			const row = await searchRawSession(raw);
			if (row.familyId) await revokeFamily(row.familyId);
			log.info(JSON.stringify({ evento: 'sesión cerrada', userId: row.userId, ip: ipOf(c) }));
		} catch {
			// Idempotente: cookie ausente, vencida o revocada igual sale con 200.
		}
	}
	clearSessionCookie(c);
	return { revoked: true };
});

/**
 * Ready Hono app answering GET /auth/me.
 * Mount it with `app.route('/', sessionMe)`.
 */
export const sessionMe = defineEndpoint(SessionMeContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const rows = await orm()
		.select({
			userId: users.id,
			username: users.username,
			accountType: users.accountType,
			rol: roles.name,
			emailVerifiedAt: users.vemail,
			terminosVersion: users.termsVersion
		})
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, ctx.user.userId), eq(users.deleted, false)))
		.limit(1);
	const row = rows[0];
	if (!row) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return {
		user_id: row.userId,
		username: row.username,
		tipo_cuenta: row.accountType,
		rol: row.rol,
		email_verificado: row.emailVerifiedAt != null,
		terminos_aceptados: row.terminosVersion === LEGAL_VERSION,
		terminos_version: LEGAL_VERSION
	};
});
