// TYPE: Functional
// ROLE: Endpoint POST /posts/:id/mensajes (publishes in the chat).
// RESPONSIBILITY: Declaring its own contract and creating via the service.
// MAIN OPERATION: createMessage is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { CreateMessageInput } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { createMessageRow } from './message-rows.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write with message quota,
 * answers 201 with the message plus the detections the service found.
 */
export const CreateMessageContract = {
	path: '/postas/:id/mensajes',
	method: 'POST',
	summary: 'Publish a message in the posta chat.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('mensaje')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: CreateMessageInput }
	],
	O: v.unknown(),
	outcomes: {
		201: 'Creado',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'chat line',
			sends: { cuerpo: 'Paso mañana a la tarde' },
			answers: { mensaje: { id: '0f3b2a1e-...' } },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts/:id/mensajes.
 * Mount it with `app.route('/', createMessage)`.
 */
export const createMessage = defineEndpoint(CreateMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const parentRaw = ctx.body['parent_id'];
	const parentId = typeof parentRaw === 'string' && parentRaw.trim() ? parentRaw.trim() : null;
	const { mensaje, detecciones } = await createMessageRow(
		ctx.user.userId,
		String(ctx.params['id']),
		String(ctx.body['cuerpo']),
		parentId
	);
	return { status: 201, body: { mensaje, detecciones } };
});
