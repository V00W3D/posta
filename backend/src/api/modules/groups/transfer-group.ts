// TYPE: Functional
// ROLE: Endpoint POST /groups/:slug/transferir (owner hands over).
// RESPONSIBILITY: Declaring its own contract and transferring via the service.
// MAIN OPERATION: transferGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { transferGroupOwner } from './group-membership.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * only the owner transfers, 200 ok.
 */
export const TransferGroupContract = {
	path: '/grupos/:slug/transferir',
	method: 'POST',
	summary: 'Transfer group ownership.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ slug: SlugParam }) },
		{ from: 'body', schema: v.object({ username: v.pipe(v.string(), v.minLength(1)) }) }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'transfiere dueño', sends: { username: 'juan' }, answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups/:slug/transferir.
 * Mount it with `app.route('/', transferGroup)`.
 */
export const transferGroup = defineEndpoint(TransferGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, own } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (own?.rol !== 'owner') throw new HTTPException(403, { message: 'Prohibido' });
	await transferGroupOwner(groupId, ctx.user.userId, String(ctx.body['username']).trim());
	return { ok: true };
});
