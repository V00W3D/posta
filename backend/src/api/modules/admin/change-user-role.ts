// TYPE: Functional
// ROLE: Endpoint PATCH /admin/users/:id/rol (change role, admin only).
// RESPONSIBILITY: Declaring its own contract and changing via the service.
// MAIN OPERATION: changeUserRole is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { CambiarRolInput } from '../../../modules/admin/contracts/admin.ts';
import { cambiarRol } from '../../../modules/admin/services/admin.ts';
import { auditar } from '../../../modules/admin/services/auditoria.ts';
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
	guards: [exigirOrigen, requerirRol('admin')],
	I: [
		{ from: 'params', schema: UserIdParams },
		{ from: 'body', schema: CambiarRolInput }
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
	const fila = await cambiarRol(id, body.role, ctx.user.userId);
	// La auditoría es registro, no parte de la respuesta: ya quedó el cambio.
	await auditar(ctx.user.userId, 'rol_cambiado', { tipo: 'usuario', id }, { rol: body.role }, ipDe(c));
	return fila;
});
