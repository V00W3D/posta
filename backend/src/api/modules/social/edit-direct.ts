// TYPE: Functional
// ROLE: Endpoint PATCH /mensajes/:id (edit own direct).
// RESPONSIBILITY: Declaring its own contract and editing via the service.
// MAIN OPERATION: editDirect is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { CrearMensajeInput } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { editarDirecto } from '../../../modules/social/directos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, only own message
 * within the window (someone else's is 404), answers 200 edited.
 */
export const EditDirectContract = {
	path: '/mensajes/:id',
	method: 'PATCH',
	summary: 'Edit my direct message.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: CrearMensajeInput }
	],
	O: v.unknown(),
	outcomes: { 200: 'Editado', 400: 'Datos inválidos', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'edita', sends: { cuerpo: 'Perdón, mañana' }, answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /mensajes/:id.
 * Mount it with `app.route('/', editDirect)`.
 */
export const editDirect = defineEndpoint(EditDirectContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return editarDirecto(ctx.user.userId, String(ctx.params['id']), String(ctx.body['cuerpo']));
});
