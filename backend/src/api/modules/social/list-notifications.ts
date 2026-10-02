// TYPE: Functional
// ROLE: Endpoint GET /notificaciones (own notification page).
// RESPONSIBILITY: Declaring its own contract and paging notifications via drizzle.
// MAIN OPERATION: listNotifications is a ready Hono app answering the contract.

import * as v from 'valibot';
import { count, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { orm } from '../../../config/pgsql.ts';
import { notificaciones } from '../../../schema.ts';
import { listarNotifs } from '../../../modules/social/notificaciones.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract, OffsetPage } from '../../contract.ts';

/**
 * The contract removes all doubt: own session read, offset page from the
 * feed caps (def 20, max 50), answers the row array with
 * X-Total-Count/X-Has-More headers like the legacy paginado().
 */
export const ListNotificationsContract = {
	path: '/notificaciones',
	method: 'GET',
	summary: 'List my notifications.',
	tags: ['social'],
	guards: [requerirSesion],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'avisos', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /notificaciones.
 * Mount it with `app.route('/', listNotifications)`.
 */
export const listNotifications = defineEndpoint(ListNotificationsContract, async (ctx, c) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const me = ctx.user.userId;
	const filas = await listarNotifs(me, page.limit, page.offset);
	// Conteo propio para el total: la bandeja ajena nunca se cuenta acá.
	const t = await orm().select({ n: count() }).from(notificaciones).where(eq(notificaciones.userId, me));
	const total = Number(t[0]?.n ?? filas.length);
	// Mismos headers que el paginado() viejo: total más si queda más.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < total));
	return filas;
});
