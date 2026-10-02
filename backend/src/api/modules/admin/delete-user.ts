// TYPE: Functional
// ROLE: Endpoint DELETE /admin/users/:id (logical delete, admin only).
// RESPONSIBILITY: Declaring its own contract and deleting via the service.
// MAIN OPERATION: deleteUser is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { darDeBaja } from '../../../modules/admin/services/admin.ts';
import { auditar } from '../../../modules/admin/services/auditoria.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const UserIdParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

/**
 * The contract removes all doubt: admin-only write, uuid param
 * (malformed → 404 without oracle), 204 with no body on success.
 */
export const DeleteUserContract = {
	path: '/admin/users/:id',
	method: 'DELETE',
	summary: 'Delete a user (logical, admin).',
	tags: ['admin'],
	guards: [exigirOrigen, requerirRol('admin')],
	I: [{ from: 'params', schema: UserIdParams }],
	O: v.unknown(),
	outcomes: {
		204: 'Dado de baja',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado'
	},
	examples: [{ title: 'baja', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /admin/users/:id.
 * Mount it with `app.route('/', deleteUser)`.
 */
export const deleteUser = defineEndpoint(DeleteUserContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	await darDeBaja(id);
	await auditar(ctx.user.userId, 'usuario_baja', { tipo: 'usuario', id }, null, ipDe(c));
	return { status: 204 };
});
