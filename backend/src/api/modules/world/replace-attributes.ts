// TYPE: Functional
// ROLE: Endpoint PUT /cuenta/atributos (owner attribute set replace).
// RESPONSIBILITY: Declaring its contract and replacing the set via reemplazarAtributos.
// MAIN OPERATION: replaceAttributes is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { isFieldError } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { replaceAttributeSet } from './attributes.ts';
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
	guards: [enforceOrigin, requireSession],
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
	const { checkAttributeSet } = await import('../../../contracts/index.ts');
	let items;
	try {
		items = checkAttributeSet((ctx.body as { atributos: unknown[] }).atributos);
	} catch (e) {
		if (isFieldError(e)) throw new HTTPException(400, { message: `Datos inválidos: ${e.field}: ${e.message}` });
		throw e;
	}
	return replaceAttributeSet(ctx.user.userId, items);
});
