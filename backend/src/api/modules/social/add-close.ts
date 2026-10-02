// TYPE: Functional
// ROLE: Endpoints POST /usuarios/:username/cercano + PUT /me/cercanos/:username.
// RESPONSIBILITY: Declaring both contracts and marking close via the service.
// MAIN OPERATION: addClose (+ addCloseAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { vincular } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const CloseParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write with follow quota,
 * answers 200 with the tie state.
 */
export const AddCloseContract = {
	path: '/usuarios/:username/cercano',
	method: 'POST',
	summary: 'Mark a user as close.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion, limitar('seguir')],
	I: [{ from: 'params', schema: CloseParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado', 429: 'Cupo agotado' },
	examples: [{ title: 'cercano', answers: { cercano: true }, code: 200 }]
} satisfies Contract;

/** Same mark under the card canonical alias path. */
export const AddCloseAliasContract = {
	...AddCloseContract,
	path: '/me/cercanos/:username',
	method: 'PUT',
	summary: 'Mark a user as close (alias).'
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/cercano.
 * Mount it with `app.route('/', addClose)`.
 */
export const addClose = defineEndpoint(AddCloseContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return vincular(ctx.user.userId, String(ctx.params['username']), 'cercano');
});

/**
 * Ready Hono app answering PUT /me/cercanos/:username.
 * Mount it with `app.route('/', addCloseAlias)`.
 */
export const addCloseAlias = defineEndpoint(AddCloseAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return vincular(ctx.user.userId, String(ctx.params['username']), 'cercano');
});
