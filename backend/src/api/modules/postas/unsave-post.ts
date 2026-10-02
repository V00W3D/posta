// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id/guardar (removes a favorite).
// RESPONSIBILITY: Declaring its own contract and removing via the service.
// MAIN OPERATION: unsavePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { quitarGuardado } from '../../../modules/postas/services/guardados.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, always 204 idempotent.
 */
export const UnsavePostContract = {
	path: '/postas/:id/guardar',
	method: 'DELETE',
	summary: 'Remove a posta from favorites.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Quitada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'unsave', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /postas/:id/guardar.
 * Mount it with `app.route('/', unsavePost)`.
 */
export const unsavePost = defineEndpoint(UnsavePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await quitarGuardado(ctx.user.userId, String(ctx.params['id']));
	return { status: 204 };
});
