// TYPE: Functional
// ROLE: Endpoint POST /mensajes/:id/reaccion (adds an emoji reaction to a comment).
// RESPONSIBILITY: Declaring its own contract and reacting via the service.
// MAIN OPERATION: reactMessageEndpoint is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { isReactionEmoji } from '../../../contracts/reacciones.ts';
import { messageVisible, reactMessage } from './message-react.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** Contrato: alta de reacción a comentario con sesión; emoji único cualquiera. */
export const ReactMessageContract = {
	path: '/mensajes/:id/reaccion',
	method: 'POST',
	summary: 'Add an emoji reaction to a comment.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ emoji: v.pipe(v.string(), v.minLength(1)) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'Ya estaba', 201: 'Creada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [
		{
			title: 'react to comment',
			sends: { emoji: '❤️' },
			answers: { reacted: true, emoji: '❤️' },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /mensajes/:id/reaccion.
 * Mount it with `app.route('/', reactMessageEndpoint)`.
 */
export const reactMessageEndpoint = defineEndpoint(ReactMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const emoji = String(ctx.body['emoji']);
	if (!isReactionEmoji(emoji))
		throw new HTTPException(400, { message: 'Datos inválidos: emoji: tiene que ser un único emoji' });
	const m = await messageVisible(String(ctx.params['id']));
	if (!m) throw new HTTPException(404, { message: 'No encontrado' });
	const created = await reactMessage(ctx.user.userId, m.id, emoji);
	return { status: created ? 201 : 200, body: { reacted: true, emoji } };
});
