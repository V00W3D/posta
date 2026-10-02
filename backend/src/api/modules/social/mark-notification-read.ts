// TYPE: Functional
// ROLE: Endpoints PATCH + POST /notificaciones/:id/leida (mark one read).
// RESPONSIBILITY: Declaring both contracts and marking read via drizzle.
// MAIN OPERATION: markNotificationRead (+ markNotificationReadAlias) are ready Hono apps.

import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { orm } from '../../../config/pgsql.ts';
import { notificaciones } from '../../../schema.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const ReadParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

/**
 * The contract removes all doubt: session write, someone else's row is 404.
 */
export const MarkNotificationReadContract = {
	path: '/notificaciones/:id/leida',
	method: 'PATCH',
	summary: 'Mark one notification as read.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: ReadParams }],
	O: v.unknown(),
	outcomes: { 200: 'Leída', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'lee una', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/** Same mark under the card canonical alias method. */
export const MarkNotificationReadAliasContract = {
	...MarkNotificationReadContract,
	method: 'POST',
	summary: 'Mark one notification as read (alias).'
} satisfies Contract;

/**
 * Shared mark: stamps the row only when it belongs to the caller.
 * The endpoint only declares the door; drizzle owns the stamp.
 */
export const runMarkRead = async (userId: string, id: string): Promise<{ ok: boolean }> => {
	const r = await orm().update(notificaciones).set({ leidaAt: sql`now()` }).where(and(eq(notificaciones.id, id), eq(notificaciones.userId, userId))).returning({ id: notificaciones.id });
	// Ajena o inexistente: 404 sin oráculo, igual que la ruta vieja.
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { ok: true };
};

/**
 * Ready Hono app answering PATCH /notificaciones/:id/leida.
 * Mount it with `app.route('/', markNotificationRead)`.
 */
export const markNotificationRead = defineEndpoint(MarkNotificationReadContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkRead(ctx.user.userId, String(ctx.params['id']));
});

/**
 * Ready Hono app answering POST /notificaciones/:id/leida.
 * Mount it with `app.route('/', markNotificationReadAlias)`.
 */
export const markNotificationReadAlias = defineEndpoint(MarkNotificationReadAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkRead(ctx.user.userId, String(ctx.params['id']));
});
