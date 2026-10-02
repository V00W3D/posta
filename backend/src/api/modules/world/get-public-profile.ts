// TYPE: Functional
// ROLE: Endpoints GET /usuarios/:username/perfil + alias /users/:username (public profile).
// RESPONSIBILITY: Declaring both profile contracts and answering via perfilPublicoDe.
// MAIN OPERATION: getPublicProfile (+getPublicProfileAlias) are ready Hono apps.

import * as v from 'valibot';
import { UsernameSchema } from 'posta-shared';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { perfilPublicoDe } from '../../../modules/world/service.ts';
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
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'perfil', answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/perfil.
 * Mount it with `app.route('/', getPublicProfile)`.
 */
export const getPublicProfile = defineEndpoint(GetPublicProfileContract, async (ctx, c) => {
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return perfilPublicoDe(String(ctx.params['username']), viewer);
});

/** Same profile under the canonical /users path. */
export const GetPublicProfileAliasContract = { ...GetPublicProfileContract, path: '/users/:username', summary: 'Read the public profile of a user (alias).' } satisfies Contract;

/**
 * Ready Hono app answering GET /users/:username.
 * Mount it with `app.route('/', getPublicProfileAlias)`.
 */
export const getPublicProfileAlias = defineEndpoint(GetPublicProfileAliasContract, async (ctx, c) => {
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return perfilPublicoDe(String(ctx.params['username']), viewer);
});
