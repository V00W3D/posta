// TYPE: Functional
// ROLE: Endpoints PUT /cuenta/atributos/:clave (upsert one pair).
// RESPONSIBILITY: Declaring both upsert contracts and answering via runUpsert.
// MAIN OPERATION: upsertAttribute is a ready Hono app.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { runUpsert } from './profile-fields.ts';

const AttrKeyParams = v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) });
const AttrOneBody = v.object({ valor: v.unknown(), visible: v.optional(v.unknown()) });

/**
 * The contract removes all doubt: session write (origin + session), upserts one pair.
 */
export const UpsertAttributeContract = {
	path: '/cuenta/atributos/:clave',
	method: 'PUT',
	summary: 'Upsert one owner attribute.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrOneBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'par', sends: { valor: 'x' }, answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /cuenta/atributos/:clave.
 * Mount it with `app.route('/', upsertAttribute)`.
 */
export const upsertAttribute = defineEndpoint(UpsertAttributeContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runUpsert(ctx.user.userId, String(ctx.params['clave']), ctx.body);
});


