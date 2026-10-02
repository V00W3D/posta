// TYPE: Functional
// ROLE: Endpoint POST /usuarios/:username/silenciar (mute).
// RESPONSIBILITY: Declaring its own contract and muting via the service.
// MAIN OPERATION: muteUser is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { silenciar } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, answers 200 muted.
 */
export const MuteUserContract = {
	path: '/usuarios/:username/silenciar',
	method: 'POST',
	summary: 'Mute a user.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'Silenciado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'silencia', answers: { estado: 'silenciado' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/silenciar.
 * Mount it with `app.route('/', muteUser)`.
 */
export const muteUser = defineEndpoint(MuteUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await silenciar(ctx.user.userId, String(ctx.params['username']));
	return { estado: 'silenciado' };
});
