// TYPE: Functional
// ROLE: Endpoint GET /cuenta/atributos (owner attribute set read).
// RESPONSIBILITY: Declaring its contract and answering via atributosPropios.
// MAIN OPERATION: listOwnAttributes is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { atributosPropios } from '../../../modules/world/atributos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session read of the owner set (all, incl. private).
 */
export const ListOwnAttributesContract = {
	path: '/cuenta/atributos',
	method: 'GET',
	summary: 'List the owner attribute set.',
	tags: ['world'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'propios', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/atributos.
 * Mount it with `app.route('/', listOwnAttributes)`.
 */
export const listOwnAttributes = defineEndpoint(ListOwnAttributesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return atributosPropios(ctx.user.userId);
});
