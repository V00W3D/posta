// TYPE: Functional
// ROLE: Endpoint PUT /cuenta/atributos (owner attribute set replace).
// RESPONSIBILITY: Declaring its contract and replacing the set via reemplazarAtributos.
// MAIN OPERATION: replaceAttributes is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ErrorCampo } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { reemplazarAtributos } from '../../../modules/world/atributos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const AttrSetBody = v.object({ atributos: v.array(v.unknown()) });

/**
 * The contract removes all doubt: session write (origin + session), replaces the whole set.
 */
export const ReplaceAttributesContract = {
	path: '/cuenta/atributos',
	method: 'PUT',
	summary: 'Replace the owner attribute set.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: AttrSetBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'reemplazo', sends: { atributos: [] }, answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /cuenta/atributos.
 * Mount it with `app.route('/', replaceAttributes)`.
 */
export const replaceAttributes = defineEndpoint(ReplaceAttributesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { chequearAtributosSet } = await import('posta-shared');
	let items;
	try {
		items = chequearAtributosSet((ctx.body as { atributos: unknown[] }).atributos);
	} catch (e) {
		if (e instanceof ErrorCampo) throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
		throw e;
	}
	return reemplazarAtributos(ctx.user.userId, items);
});
