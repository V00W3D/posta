// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edits the own posta).
// RESPONSIBILITY: Declaring its own contract and editing via the service.
// MAIN OPERATION: updatePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { EditarPostaInput } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { requerirAutorOPermisoGrupo } from '../../../modules/postas/services/autoria.ts';
import { editarPosta } from '../../../modules/postas/services/editar.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard (foreign is 403), body validated by the shared schema.
 */
export const UpdatePostContract = {
	path: '/postas/:id',
	method: 'PATCH',
	summary: 'Edit the own posta.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, requerirAutorOPermisoGrupo()],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: EditarPostaInput }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Sin permiso', 404: 'No encontrado' },
	examples: [
		{
			title: 'title fix',
			sends: { titulo: 'Bici encontrada' },
			answers: { id: '0f3b2a1e-...' },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /postas/:id.
 * Mount it with `app.route('/', updatePost)`.
 */
export const updatePost = defineEndpoint(UpdatePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return editarPosta(ctx.user.userId, String(ctx.params['id']), ctx.body as object);
});
