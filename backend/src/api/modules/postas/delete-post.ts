// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id (archives the own posta, soft delete).
// RESPONSIBILITY: Declaring its own contract and archiving via the service.
// MAIN OPERATION: deletePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { requerirAutorOPermisoGrupo } from '../../../modules/postas/services/autoria.ts';
import { borrarPosta } from '../../../modules/postas/services/borrar.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard, soft delete answering 200 idempotent (retry also 200).
 */
export const DeletePostContract = {
	path: '/postas/:id',
	method: 'DELETE',
	summary: 'Archive the own posta.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, requerirAutorOPermisoGrupo()],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Sin permiso', 404: 'No encontrado' },
	examples: [{ title: 'archive mine', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /postas/:id.
 * Mount it with `app.route('/', deletePost)`.
 */
export const deletePost = defineEndpoint(DeletePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await borrarPosta(ctx.user.userId, String(ctx.params['id']));
	return { ok: true };
});
