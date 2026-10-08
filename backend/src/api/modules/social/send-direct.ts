// TYPE: Functional
// ROLE: Endpoints POST /mensajes/directos/:username + POST /mensajes (send direct).
// RESPONSIBILITY: Declaring both contracts and sending via the service.
// MAIN OPERATION: sendDirect (+ sendDirectAlias) are ready Hono apps.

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
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [{ title: 'directo', sends: { cuerpo: 'Hola' }, answers: {}, code: 201 }]
} satisfies Contract;

/** Same send under the card canonical alias path (destinatario in body). */
export const SendDirectAliasContract = {
	path: '/mensajes',
	method: 'POST',
	summary: 'Send a direct message (alias).',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('mensaje')],
	I: [
		{ from: 'body', schema: v.object({ destinatario: v.pipe(v.string(), v.minLength(1)), cuerpo: v.pipe(v.string(), v.minLength(1)) }) }
	],
	O: v.unknown(),
	outcomes: {
		201: 'Enviado',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [{ title: 'directo alias', sends: { destinatario: 'juan', cuerpo: 'Hola' }, answers: {}, code: 201 }]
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

/**
 * Ready Hono app answering POST /mensajes.
 * Mount it with `app.route('/', sendDirectAlias)`.
 */
export const sendDirectAlias = defineEndpoint(SendDirectAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await sendDirectMessage(ctx.user.userId, String(ctx.body['destinatario']), String(ctx.body['cuerpo']));
	return { status: 201, body: out };
});
