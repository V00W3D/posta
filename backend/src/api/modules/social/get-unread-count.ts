// TYPE: Functional
// ROLE: Endpoint GET /notificaciones/contador (unread count).
// RESPONSIBILITY: Declaring its own contract and counting via the service.
// MAIN OPERATION: getUnreadCount is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { contarSinLeer } from '../../../modules/social/notificaciones.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: own session read, answers the unread count.
 */
export const GetUnreadCountContract = {
	path: '/notificaciones/contador',
	method: 'GET',
	summary: 'Count my unread notifications.',
	tags: ['social'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'contador', answers: { sin_leer: 0 }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /notificaciones/contador.
 * Mount it with `app.route('/', getUnreadCount)`.
 */
export const getUnreadCount = defineEndpoint(GetUnreadCountContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return { sin_leer: await contarSinLeer(ctx.user.userId) };
});
