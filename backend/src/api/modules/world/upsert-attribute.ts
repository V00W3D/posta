// TYPE: Functional
// ROLE: Endpoints PUT /cuenta/atributos/:clave + alias /me/atributos/:clave (upsert one pair).
// RESPONSIBILITY: Declaring both upsert contracts and answering via runUpsert.
// MAIN OPERATION: upsertAttribute (+upsertAttributeAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { runUpsert } from './common.ts';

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
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrOneBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'par', sends: { valor: 'x' }, answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /cuenta/atributos/:clave.
 * Mount it with `app.route('/', upsertAttribute)`.
 */
export const upsertAttribute = defineEndpoint(UpsertAttributeContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runUpsert(ctx.user.userId, String(ctx.params['clave']), ctx.body);
});

/** Same upsert under the canonical /me path. */
export const UpsertAttributeAliasContract = { ...UpsertAttributeContract, path: '/me/atributos/:clave', summary: 'Upsert one owner attribute (alias).' } satisfies Contract;

/**
 * Ready Hono app answering PUT /me/atributos/:clave.
 * Mount it with `app.route('/', upsertAttributeAlias)`.
 */
export const upsertAttributeAlias = defineEndpoint(UpsertAttributeAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runUpsert(ctx.user.userId, String(ctx.params['clave']), ctx.body);
});
