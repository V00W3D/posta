// TYPE: Functional
// ROLE: Endpoints PATCH /cuenta/foto (owner photo write).
// RESPONSIBILITY: Declaring both photo-write contracts and answering via runSaveField.
// MAIN OPERATION: updatePhoto is a ready Hono app.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { photoDef, runSaveField } from './profile-fields.ts';

const PhotoBody = v.object({ foto_url: v.optional(v.unknown(), null) });

/**
 * The contract removes all doubt: session write (origin + session), photo URL or empty (clears).
 */
export const UpdatePhotoContract = {
	path: '/cuenta/foto',
	method: 'PATCH',
	summary: 'Update the owner photo.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: PhotoBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'foto', sends: { foto_url: null }, answers: { foto_url: null } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/foto.
 * Mount it with `app.route('/', updatePhoto)`.
 */
export const updatePhoto = defineEndpoint(UpdatePhotoContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, photoDef, (ctx.body as Record<string, unknown>)['foto_url']);
});


