// TYPE: Functional
// ROLE: Endpoint PATCH /mensajes/directos/:id/estado (mute/hide chat).
// RESPONSIBILITY: Declaring its own contract and patching state via the service.
// MAIN OPERATION: updateConversationState is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { setConversationState } from './direct-conv.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, answers 200 ok.
 */
export const UpdateConversationStateContract = {
	path: '/mensajes/directos/:id/estado',
	method: 'PATCH',
	summary: 'Mute or hide a direct chat.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ silenciada: v.optional(v.boolean()), oculta: v.optional(v.boolean()), laya: v.optional(v.boolean()) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'silencia chat', sends: { silenciada: true }, answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /mensajes/directos/:id/estado.
 * Mount it with `app.route('/', updateConversationState)`.
 */
export const updateConversationState = defineEndpoint(UpdateConversationStateContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await setConversationState(ctx.user.userId, String(ctx.params['id']), ctx.body as { silenciada?: boolean; oculta?: boolean; laya?: boolean });
	return { ok: true };
});
