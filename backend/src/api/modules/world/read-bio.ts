// TYPE: Functional
// ROLE: Endpoint GET /cuenta/bio (owner bio read).
// RESPONSIBILITY: Declaring its contract and answering via runReadField.
// MAIN OPERATION: readBio is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { bioDef, runReadField } from './profile-fields.ts';

/**
 * The contract removes all doubt: session read of the owner bio.
 */
export const ReadBioContract = {
	path: '/cuenta/bio',
	method: 'GET',
	summary: 'Read the owner bio.',
	tags: ['world'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'mi bio', answers: { bio: null }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/bio.
 * Mount it with `app.route('/', readBio)`.
 */
export const readBio = defineEndpoint(ReadBioContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, bioDef);
});
