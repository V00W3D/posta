// TYPE: Functional
// ROLE: Endpoints POST /notifications/leer-todas + POST /notifications/leidas.
// RESPONSIBILITY: Declaring both contracts and marking all read via drizzle.
// MAIN OPERATION: markAllRead (+ markAllReadAlias) are ready Hono apps.

import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { orm } from '../../../db.ts';
import { notifications } from '../../../schema.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, stamps every unread own row.
 */
export const MarkAllReadContract = {
	path: '/notificaciones/leer-todas',
	method: 'POST',
	summary: 'Mark all my notifications as read.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'Leídas', 401: 'Sin sesión' },
	examples: [{ title: 'lee todas', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/** Same mark under the card canonical alias path. */
export const MarkAllReadAliasContract = {
	...MarkAllReadContract,
	path: '/notificaciones/leidas',
	summary: 'Mark all my notifications as read (alias).'
} satisfies Contract;

/**
 * Shared mark: stamps every unread own row, nothing else.
 * The endpoint only declares the door; drizzle owns the stamp.
 */
export const runMarkAllRead = async (userId: string): Promise<{ ok: boolean }> => {
	await orm().update(notifications).set({ readAt: sql`now()` }).where(and(eq(notifications.userId, userId), sql`${notifications.readAt} IS NULL`));
	return { ok: true };
};

/**
 * Ready Hono app answering POST /notifications/leer-todas.
 * Mount it with `app.route('/', markAllRead)`.
 */
export const markAllRead = defineEndpoint(MarkAllReadContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkAllRead(ctx.user.userId);
});

/**
 * Ready Hono app answering POST /notifications/leidas.
 * Mount it with `app.route('/', markAllReadAlias)`.
 */
export const markAllReadAlias = defineEndpoint(MarkAllReadAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkAllRead(ctx.user.userId);
});
