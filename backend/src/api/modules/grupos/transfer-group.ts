// TYPE: Functional
// ROLE: Endpoint POST /grupos/:slug/transferir (owner hands over).
// RESPONSIBILITY: Declaring its own contract and transferring via the service.
// MAIN OPERATION: transferGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { transferirGrupo } from '../../../modules/grupos/miembros.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * only the owner transfers, 200 ok.
 */
export const TransferGroupContract = {
	path: '/grupos/:slug/transferir',
	method: 'POST',
	summary: 'Transfer group ownership.',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) },
		{ from: 'body', schema: v.object({ username: v.pipe(v.string(), v.minLength(1)) }) }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [{ title: 'transfiere dueño', sends: { username: 'juan' }, answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /grupos/:slug/transferir.
 * Mount it with `app.route('/', transferGroup)`.
 */
export const transferGroup = defineEndpoint(TransferGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { gid, propio } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (propio?.rol !== 'owner') throw new HTTPException(403, { message: 'Prohibido' });
	await transferirGrupo(gid, ctx.user.userId, String(ctx.body['username']).trim());
	return { ok: true };
});
