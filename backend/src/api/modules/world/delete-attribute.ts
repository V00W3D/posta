// TYPE: Functional
// ROLE: Endpoints DELETE /cuenta/atributos/:clave + alias /me/atributos/:clave (idempotent delete).
// RESPONSIBILITY: Declaring both delete contracts and answering via quitarAtributo.
// MAIN OPERATION: deleteAttribute (+deleteAttributeAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { quitarAtributo } from '../../../modules/world/atributos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const AttrKeyParams = v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) });

/**
 * The contract removes all doubt: session write (origin + session), idempotent delete.
 */
export const DeleteAttributeContract = {
	path: '/cuenta/atributos/:clave',
	method: 'DELETE',
	summary: 'Delete one owner attribute (idempotent).',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: AttrKeyParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'baja', answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /cuenta/atributos/:clave.
 * Mount it with `app.route('/', deleteAttribute)`.
 */
export const deleteAttribute = defineEndpoint(DeleteAttributeContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return quitarAtributo(ctx.user.userId, String(ctx.params['clave']));
});

/** Same delete under the canonical /me path. */
export const DeleteAttributeAliasContract = { ...DeleteAttributeContract, path: '/me/atributos/:clave', summary: 'Delete one owner attribute (alias).' } satisfies Contract;

/**
 * Ready Hono app answering DELETE /me/atributos/:clave.
 * Mount it with `app.route('/', deleteAttributeAlias)`.
 */
export const deleteAttributeAlias = defineEndpoint(DeleteAttributeAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return quitarAtributo(ctx.user.userId, String(ctx.params['clave']));
});
