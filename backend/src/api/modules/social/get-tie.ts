// TYPE: Functional
// ROLE: Endpoint GET /usuarios/:username/vinculo (tie state).
// RESPONSIBILITY: Declaring its own contract and reading the tie via the service.
// MAIN OPERATION: getTie is a ready Hono app answering the contract.

import * as v from 'valibot';
import { UsernameSchema } from 'posta-shared';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { estadoDe } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public read, with session it carries
 * the own state, without it the neutral one.
 */
export const GetTieContract = {
	path: '/usuarios/:username/vinculo',
	method: 'GET',
	summary: 'Read the tie state with a user.',
	tags: ['social'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'estado', answers: { estado: 'nada' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/vinculo.
 * Mount it with `app.route('/', getTie)`.
 */
export const getTie = defineEndpoint(GetTieContract, async (ctx, c) => {
	// Lectura pública: sin sesión se responde el estado neutro.
	let origen: string | null = null;
	try {
		origen = (await usuarioOpcional(c))?.userId ?? null;
	} catch {
		origen = null;
	}
	return estadoDe(origen, String(ctx.params['username']));
});
