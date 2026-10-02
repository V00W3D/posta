// TYPE: Functional
// ROLE: Endpoint POST /mensajes/:conversacion/rechazar (reject chat request).
// RESPONSIBILITY: Declaring its own contract and rejecting via the service.
// MAIN OPERATION: rejectConversation is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { rechazarSolicitudConv } from '../../../modules/social/directos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const RejectConversationContract = {
	path: '/mensajes/:conversacion/rechazar',
	method: 'POST',
	summary: 'Reject a direct chat request.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ conversacion: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Rechazada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'rechaza chat', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /mensajes/:conversacion/rechazar.
 * Mount it with `app.route('/', rejectConversation)`.
 */
export const rejectConversation = defineEndpoint(RejectConversationContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await rechazarSolicitudConv(ctx.user.userId, String(ctx.params['conversacion']));
	return { status: 204 };
});
