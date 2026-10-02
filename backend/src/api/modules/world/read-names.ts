// TYPE: Functional
// ROLE: Endpoint GET /cuenta/nombres (owner names read).
// RESPONSIBILITY: Declaring its contract and answering via nombresDe.
// MAIN OPERATION: readNames is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { nombresDe } from '../../../modules/world/controllers.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session read of the owner names.
 */
export const ReadNamesContract = {
	path: '/cuenta/nombres',
	method: 'GET',
	summary: 'Read the owner names.',
	tags: ['world'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'mis nombres', answers: { first_name: '' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/nombres.
 * Mount it with `app.route('/', readNames)`.
 */
export const readNames = defineEndpoint(ReadNamesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return nombresDe(ctx.user.userId);
});
