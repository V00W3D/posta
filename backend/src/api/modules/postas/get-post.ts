// TYPE: Functional
// ROLE: Endpoint GET /postas/:id (public detail, 404 without oracle).
// RESPONSIBILITY: Declaring its own contract and returning the live detail.
// MAIN OPERATION: getPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ipDe, usuarioOpcional } from '../../../modules/auth/guard.ts';
import { verPosta } from '../../../modules/postas/services/detalle.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public (no guards), uuid param (malformed
 * is 404 like missing, no oracle), answers the live detail even when solved.
 */
export const GetPostContract = {
	path: '/postas/:id',
	method: 'GET',
	summary: 'Show the live detail of a posta.',
	tags: ['postas'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [
		{
			title: 'live detail',
			answers: { id: '0f3b2a1e-...' },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /postas/:id.
 * Mount it with `app.route('/', getPost)`.
 */
export const getPost = defineEndpoint(GetPostContract, async (ctx, c) => {
	// Public read with view counting: the service records the view by IP.
	const me = await usuarioOpcional(c);
	const detail = await verPosta(String(ctx.params['id']), me?.userId ?? null, ipDe(c));
	if (!detail) throw new HTTPException(404, { message: 'No encontrado' });
	return detail;
});
