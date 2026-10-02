// TYPE: Functional
// ROLE: Endpoint GET /mensajes/directos/:id (chat with date cursor).
// RESPONSIBILITY: Declaring its own contract and listing the chat via the service.
// MAIN OPERATION: readChat is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { listarChat } from '../../../modules/social/directos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const ChatQuery = v.object({
	antes: v.optional(v.string(), undefined),
	limit: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'limit no es entero')), undefined)
});

/**
 * The contract removes all doubt: own session read, date cursor
 * (`antes`) with limit 50, someone else's chat is 404.
 */
export const ReadChatContract = {
	path: '/mensajes/directos/:id',
	method: 'GET',
	summary: 'List one direct chat.',
	tags: ['social'],
	guards: [requerirSesion],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: ChatQuery }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'chat', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mensajes/directos/:id.
 * Mount it with `app.route('/', readChat)`.
 */
export const readChat = defineEndpoint(ReadChatContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const antes = ctx.query['antes'] === undefined ? null : String(ctx.query['antes']);
	const limit = ctx.query['limit'] === undefined ? 50 : Number(ctx.query['limit']) || 50;
	return listarChat(ctx.user.userId, String(ctx.params['id']), limit, antes);
});
