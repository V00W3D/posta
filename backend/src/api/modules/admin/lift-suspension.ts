// TYPE: Functional
// ROLE: Endpoint POST /admin/moderacion/levantar (lift a suspension early, admin only).
// RESPONSIBILITY: Declaring its own contract and lifting via the service.
// MAIN OPERATION: liftSuspension is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { levantarSuspension } from '../../../modules/admin/services/moderacion.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const LevantarBody = v.object({ user_id: v.string() });

/**
 * The contract removes all doubt: admin-only write, lifts the suspension
 * before its term, answers the updated row.
 */
export const LiftSuspensionContract = {
	path: '/admin/moderacion/levantar',
	method: 'POST',
	summary: 'Lift a suspension before its term (admin).',
	tags: ['admin'],
	guards: [exigirOrigen, requerirRol('admin')],
	I: [{ from: 'body', schema: LevantarBody }],
	O: v.unknown(),
	outcomes: {
		200: 'Suspensión levantada',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado'
	},
	examples: [{ title: 'levanta', sends: { user_id: '0f3b2a1e-...' }, answers: { id: '0f3b2a1e-...' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /admin/moderacion/levantar.
 * Mount it with `app.route('/', liftSuspension)`.
 */
export const liftSuspension = defineEndpoint(LiftSuspensionContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return levantarSuspension(ctx.user.userId, ipDe(c), String(ctx.body['user_id']));
});
