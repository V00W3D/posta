// TYPE: Functional
// ROLE: Endpoints DELETE /usuarios/:username/cercano + DELETE /me/cercanos/:username.
// RESPONSIBILITY: Declaring both contracts and unmarking close via the service.
// MAIN OPERATION: removeClose (+ removeCloseAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { desvincular } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const UncloseParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const RemoveCloseContract = {
	path: '/usuarios/:username/cercano',
	method: 'DELETE',
	summary: 'Unmark a user as close.',
	tags: ['social'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: UncloseParams }],
	outcomes: { 204: 'Desmarcado', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'quita', answers: null, code: 204 }]
} satisfies Contract;

/** Same unmark under the card canonical alias path. */
export const RemoveCloseAliasContract = {
	...RemoveCloseContract,
	path: '/me/cercanos/:username',
	summary: 'Unmark a user as close (alias).'
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /usuarios/:username/cercano.
 * Mount it with `app.route('/', removeClose)`.
 */
export const removeClose = defineEndpoint(RemoveCloseContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await desvincular(ctx.user.userId, String(ctx.params['username']), 'cercano');
	return { status: 204 };
});

/**
 * Ready Hono app answering DELETE /me/cercanos/:username.
 * Mount it with `app.route('/', removeCloseAlias)`.
 */
export const removeCloseAlias = defineEndpoint(RemoveCloseAliasContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await desvincular(ctx.user.userId, String(ctx.params['username']), 'cercano');
	return { status: 204 };
});
