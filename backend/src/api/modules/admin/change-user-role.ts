// TYPE: Functional
// ROLE: Endpoint PATCH /admin/users/:id/rol (change role, admin only).
// RESPONSIBILITY: Declaring its own contract and changing via the service.
// MAIN OPERATION: changeUserRole is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, ipOf, requireRole } from '../../middleware/auth.ts';
import { ChangeRoleInput } from './users-admin.ts';
import { updateUserRole } from './users-admin.ts';
import { audit } from './audit.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const UserIdParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

/**
 * The contract removes all doubt: admin-only write (origin + role),
 * uuid param (malformed → 404 without oracle), body validated with field.
 */
export const ChangeUserRoleContract = {
	path: '/admin/users/:id/rol',
	method: 'PATCH',
	summary: 'Change a user role (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [
		{ from: 'params', schema: UserIdParams },
		{ from: 'body', schema: ChangeRoleInput }
	],
	O: v.unknown(),
	outcomes: {
		200: 'Rol cambiado',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado'
	},
	examples: [{ title: 'hace admin', sends: { role: 'admin' }, answers: { id: '0f3b2a1e-...' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /admin/users/:id/rol.
 * Mount it with `app.route('/', changeUserRole)`.
 */
export const changeUserRole = defineEndpoint(ChangeUserRoleContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const body = ctx.body as { role: string };
	const row = await updateUserRole(id, body.role, ctx.user.userId);
	// La auditoría es registro, no parte de la respuesta: ya quedó el cambio.
	await audit(ctx.user.userId, 'rol_cambiado', { tipo: 'usuario', id }, { role: body.role }, ipOf(c));
	return row;
});
