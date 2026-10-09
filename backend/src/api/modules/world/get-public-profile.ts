// TYPE: Functional
// ROLE: Endpoints GET /usuarios/:username/perfil (public profile).
// RESPONSIBILITY: Declaring both profile contracts and answering via perfilPublicoDe.
// MAIN OPERATION: getPublicProfile is a ready Hono app.

import * as v from 'valibot';
import { UsernameSchema } from '../../../contracts/index.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { publicProfileOf } from './public-profile.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const UsernameParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: public profile (404 when blocked or missing).
 */
export const GetPublicProfileContract = {
	path: '/usuarios/:username/perfil',
	method: 'GET',
	summary: 'Read the public profile of a user.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'params', schema: UsernameParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'perfil', answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/perfil.
 * Mount it with `app.route('/', getPublicProfile)`.
 */
export const getPublicProfile = defineEndpoint(GetPublicProfileContract, async (ctx, c) => {
	let viewer: string | null = null;
	try { viewer = (await optionalUser(c))?.userId ?? null; } catch { viewer = null; }
	return publicProfileOf(String(ctx.params['username']), viewer);
});


