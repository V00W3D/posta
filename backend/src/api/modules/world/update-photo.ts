// TYPE: Functional
// ROLE: Endpoints PATCH /cuenta/foto + alias /me/foto (owner photo write).
// RESPONSIBILITY: Declaring both photo-write contracts and answering via runSaveField.
// MAIN OPERATION: updatePhoto (+updatePhotoAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { photoDef, runSaveField } from './common.ts';

const PhotoBody = v.object({ foto_url: v.optional(v.unknown(), null) });

/**
 * The contract removes all doubt: session write (origin + session), photo URL or empty (clears).
 */
export const UpdatePhotoContract = {
	path: '/cuenta/foto',
	method: 'PATCH',
	summary: 'Update the owner photo.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: PhotoBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'foto', sends: { foto_url: null }, answers: { foto_url: null }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/foto.
 * Mount it with `app.route('/', updatePhoto)`.
 */
export const updatePhoto = defineEndpoint(UpdatePhotoContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, photoDef, (ctx.body as Record<string, unknown>)['foto_url']);
});

/** Same photo write under the canonical /me path. */
export const UpdatePhotoAliasContract = { ...UpdatePhotoContract, path: '/me/foto', summary: 'Update the owner photo (alias).' } satisfies Contract;

/**
 * Ready Hono app answering PATCH /me/foto.
 * Mount it with `app.route('/', updatePhotoAlias)`.
 */
export const updatePhotoAlias = defineEndpoint(UpdatePhotoAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, photoDef, (ctx.body as Record<string, unknown>)['foto_url']);
});
