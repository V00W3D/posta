// TYPE: Functional
// ROLE: Endpoints POST /mensajes/directos/:username + POST /mensajes (send direct).
// RESPONSIBILITY: Declaring both contracts and sending via the service.
// MAIN OPERATION: sendDirect is a ready Hono app.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { CreateMessageInput, UsernameSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { sendDirectMessage } from './direct-send.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write with message quota,
 * answers 201 with the sent message.
 */
export const SendDirectContract = {
	path: '/mensajes/directos/:username',
	method: 'POST',
	summary: 'Send a direct message to a user.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('mensaje')],
	I: [
		{ from: 'params', schema: v.object({ username: UsernameSchema }) },
		{ from: 'body', schema: CreateMessageInput }
	],
	O: v.unknown(),
	outcomes: {
		201: 'Enviado',
	},
	examples: [{ title: 'directo', sends: { cuerpo: 'Hola' }, answers: {} }]
} satisfies Contract;


/**
 * Ready Hono app answering POST /mensajes/directos/:username.
 * Mount it with `app.route('/', sendDirect)`.
 */
export const sendDirect = defineEndpoint(SendDirectContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await sendDirectMessage(ctx.user.userId, String(ctx.params['username']), String(ctx.body['cuerpo']));
	return { status: 201, body: out };
});

