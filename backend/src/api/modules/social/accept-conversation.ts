// TYPE: Functional
// ROLE: Endpoint POST /mensajes/:conversacion/aceptar (accept chat request).
// RESPONSIBILITY: Declaring its own contract and accepting via the service.
// MAIN OPERATION: acceptConversation is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { aceptarSolicitudConv } from '../../../modules/social/directos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, answers 200 ok.
 */
export const AcceptConversationContract = {
	path: '/mensajes/:conversacion/aceptar',
	method: 'POST',
	summary: 'Accept a direct chat request.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ conversacion: v.pipe(v.string(), v.uuid()) }) }],
	O: v.unknown(),
	outcomes: { 200: 'Aceptada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'acepta chat', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /mensajes/:conversacion/aceptar.
 * Mount it with `app.route('/', acceptConversation)`.
 */
export const acceptConversation = defineEndpoint(AcceptConversationContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await aceptarSolicitudConv(ctx.user.userId, String(ctx.params['conversacion']));
	return { ok: true };
});
