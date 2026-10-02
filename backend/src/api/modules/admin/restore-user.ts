// TYPE: Functional
// ROLE: Endpoints PATCH + POST /admin/users/:id/restaurar (undo logical delete, admin only).
// RESPONSIBILITY: Declaring both contracts and restoring via the service.
// MAIN OPERATION: restoreUser (+ restoreUserAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { restaurar } from '../../../modules/admin/services/admin.ts';
import { auditar } from '../../../modules/admin/services/auditoria.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Ctx } from '../../mount.ts';
import type { Context } from 'hono';
import type { Contract } from '../../contract.ts';

const UserIdParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

/**
 * The contract removes all doubt: admin-only write, uuid param
 * (malformed → 404 without oracle), answers the restored row.
 */
export const RestoreUserContract = {
	path: '/admin/users/:id/restaurar',
	method: 'PATCH',
	summary: 'Restore a deleted user (admin).',
	tags: ['admin'],
	guards: [exigirOrigen, requerirRol('admin')],
	I: [{ from: 'params', schema: UserIdParams }],
	O: v.unknown(),
	outcomes: {
		200: 'Restaurado',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado'
	},
	examples: [{ title: 'restaura', answers: { id: '0f3b2a1e-...' }, code: 200 }]
} satisfies Contract;

/** Same restore under the legacy POST alias path. */
export const RestoreUserAliasContract = {
	...RestoreUserContract,
	method: 'POST',
	summary: 'Restore a deleted user (alias, admin).'
} satisfies Contract;

/**
 * Restore helper: the service reverts the delete, the audit logs who did it.
 * Shared by both verbs so the two paths can never drift apart.
 */
const restore = async (ctx: Ctx, c: Context) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const fila = await restaurar(id);
	await auditar(ctx.user.userId, 'usuario_restaurado', { tipo: 'usuario', id }, null, ipDe(c));
	return fila;
};

/**
 * Ready Hono app answering PATCH /admin/users/:id/restaurar.
 * Mount it with `app.route('/', restoreUser)`.
 */
export const restoreUser = defineEndpoint(RestoreUserContract, restore);

/**
 * Ready Hono app answering POST /admin/users/:id/restaurar.
 * Mount it with `app.route('/', restoreUserAlias)`.
 */
export const restoreUserAlias = defineEndpoint(RestoreUserAliasContract, restore);
