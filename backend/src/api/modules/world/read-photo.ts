// TYPE: Functional
// ROLE: Endpoints GET /cuenta/foto + alias /me/foto (owner photo read).
// RESPONSIBILITY: Declaring both photo-read contracts and answering via runReadField.
// MAIN OPERATION: readPhoto (+readPhotoAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requerirSesion } from '../../../modules/auth/guard.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { photoDef, runReadField } from './common.ts';

/**
 * The contract removes all doubt: session read of the owner photo.
 */
export const ReadPhotoContract = {
	path: '/cuenta/foto',
	method: 'GET',
	summary: 'Read the owner photo.',
	tags: ['world'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'mi foto', answers: { foto_url: null }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/foto.
 * Mount it with `app.route('/', readPhoto)`.
 */
export const readPhoto = defineEndpoint(ReadPhotoContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, photoDef);
});

/** Same photo read under the canonical /me path. */
export const ReadPhotoAliasContract = { ...ReadPhotoContract, path: '/me/foto', summary: 'Read the owner photo (alias).' } satisfies Contract;

/**
 * Ready Hono app answering GET /me/foto.
 * Mount it with `app.route('/', readPhotoAlias)`.
 */
export const readPhotoAlias = defineEndpoint(ReadPhotoAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, photoDef);
});
