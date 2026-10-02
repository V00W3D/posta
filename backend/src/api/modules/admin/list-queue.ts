// TYPE: Functional
// ROLE: Endpoint GET /admin/moderacion (pending queue grouped by object, admin only).
// RESPONSIBILITY: Declaring its own contract and reading via the service.
// MAIN OPERATION: listQueue is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirRol } from '../../../modules/auth/guard.ts';
import { cola } from '../../../modules/admin/services/moderacion.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: admin-only read, no inputs,
 * answers the pending groups with their history.
 */
export const ListQueueContract = {
	path: '/admin/moderacion',
	method: 'GET',
	summary: 'Pending moderation queue grouped by object (admin).',
	tags: ['admin'],
	guards: [requerirRol('admin')],
	I: [],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
		401: 'Sin sesión',
		403: 'Sin permiso'
	},
	examples: [{ title: 'cola', answers: [{ objeto_tipo: 'posta' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /admin/moderacion.
 * Mount it with `app.route('/', listQueue)`.
 */
export const listQueue = defineEndpoint(ListQueueContract, async (ctx) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return cola();
});
