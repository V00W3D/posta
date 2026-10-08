// TYPE: Functional
// ROLE: Endpoint PATCH /cuenta/bio (owner bio write).
// RESPONSIBILITY: Declaring its contract and answering via runSaveField.
// MAIN OPERATION: updateBio is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { bioDef, runSaveField } from './profile-fields.ts';

const BioBody = v.object({ bio: v.optional(v.unknown(), null) });

/**
 * The contract removes all doubt: session write (origin + session), bio up to 280 chars (empty clears).
 */
export const UpdateBioContract = {
	path: '/cuenta/bio',
	method: 'PATCH',
	summary: 'Update the owner bio.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: BioBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'bio', sends: { bio: 'Hola' }, answers: { bio: 'Hola' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/bio.
 * Mount it with `app.route('/', updateBio)`.
 */
export const updateBio = defineEndpoint(UpdateBioContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, bioDef, (ctx.body as Record<string, unknown>)['bio']);
});
