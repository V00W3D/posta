// TYPE: Functional
// ROLE: Endpoints GET/DELETE de sesiones vigentes.
import { Contract } from '../../contract.ts';
import { clearSessionCookie, enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { listSessions as fetchSessions, revokeAllExcept, revokeFamily, revokeOtherFamily } from './session.ts';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── sessions.ts:  Endpoints GET/DELETE /sesiones (familias de sesión vigentes). ──
/** Family in the path: valid uuid or 404 without oracle (same as missing). */
const FamilyParams = v.object({ familia: v.pipe(v.string(), v.uuid()) });

/**
 * Lists the caller's live session families (the current one flagged).
 * Needs session only: no origin, no quota.
 */
export const ListSessionsContract = {
	path: '/sesiones',
	method: 'GET',
	summary: 'List my live session families.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.array(v.looseObject({})),
	outcomes: { 200: 'Sesiones' },
	examples: [{ title: 'lista sesiones', answers: [] }]
} satisfies Contract;

/**
 * Closes one family of mine; someone else's (or missing) is 404.
 * Closing the current one also clears the cookie (equals logout).
 */
export const CloseSessionContract = {
	path: '/sesiones/:familia',
	method: 'DELETE',
	summary: 'Close one of my session families.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: FamilyParams }],
	O: v.looseObject({ cerrada: v.boolean(), actual: v.boolean() }),
	outcomes: { 200: 'Cerrada' },
	examples: [{ title: 'cierra una', answers: { cerrada: true, actual: false } }]
} satisfies Contract;

/** Closes every family of mine except the current one. */
export const CloseOtherSessionsContract = {
	path: '/sesiones',
	method: 'DELETE',
	summary: 'Close every session family except the current one.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'query', schema: v.object({ excepto: v.optional(v.picklist(['actual'])) }) }],
	O: v.looseObject({ cerradas: v.number() }),
	outcomes: { 200: 'Cerradas' },
	examples: [{ title: 'cierra otras', answers: { cerradas: 2 } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /sesiones.
 * Mount it with `app.route('/', listSessions)`.
 */
export const listSessions = defineEndpoint(ListSessionsContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return fetchSessions(ctx.user.userId, ctx.user.familyId);
});

/**
 * Ready Hono app answering DELETE /sesiones/:familia.
 * Mount it with `app.route('/', closeSession)`.
 */
export const closeSession = defineEndpoint(CloseSessionContract, async (ctx, c) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const family = String(ctx.params['familia']);
	if (family === 'actual' || family === 'otras')
		throw new HTTPException(404, { message: 'No encontrado' });
	if (ctx.user.familyId === family) {
		await revokeFamily(family);
		clearSessionCookie(c);
		return { cerrada: true, actual: true };
	}
	await revokeOtherFamily(family, ctx.user.userId);
	return { cerrada: true, actual: false };
});

/**
 * Ready Hono app answering DELETE /sesiones.
 * Mount it with `app.route('/', closeOtherSessions)`.
 */
export const closeOtherSessions = defineEndpoint(CloseOtherSessionsContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	if (!ctx.user.familyId) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const closed = await revokeAllExcept(ctx.user.userId, ctx.user.familyId);
	return { cerradas: closed };
});
