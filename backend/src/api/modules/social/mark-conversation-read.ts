// TYPE: Functional
// ROLE: Endpoint POST /mensajes/directos/:id/leido (mark chat read).
// RESPONSIBILITY: Declaring its own contract and marking read via the service.
// MAIN OPERATION: markConversationRead is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { marcarLeido } from '../../../modules/social/directos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, answers 200 ok.
 */
export const MarkConversationReadContract = {
	path: '/mensajes/directos/:id/leido',
	method: 'POST',
	summary: 'Mark a direct chat as read.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.unknown(),
	outcomes: { 200: 'Leído', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'lee chat', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /mensajes/directos/:id/leido.
 * Mount it with `app.route('/', markConversationRead)`.
 */
export const markConversationRead = defineEndpoint(MarkConversationReadContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await marcarLeido(ctx.user.userId, String(ctx.params['id']));
	return { ok: true };
});
