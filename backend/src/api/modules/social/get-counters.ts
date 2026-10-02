// TYPE: Functional
// ROLE: Endpoint GET /usuarios/:username/contadores (red counters).
// RESPONSIBILITY: Declaring its own contract and counting via the service.
// MAIN OPERATION: getCounters is a ready Hono app answering the contract.

import * as v from 'valibot';
import { UsernameSchema } from 'posta-shared';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { contarRed } from '../../../modules/social/vinculos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public read, answers both counters.
 */
export const GetCountersContract = {
	path: '/usuarios/:username/contadores',
	method: 'GET',
	summary: 'Count the followers and following of a user.',
	tags: ['social'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'contadores', answers: { seguidores: 0, seguidos: 0 }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/contadores.
 * Mount it with `app.route('/', getCounters)`.
 */
export const getCounters = defineEndpoint(GetCountersContract, async (ctx, c) => {
	// Lectura pública: sin sesión el servicio aplica la vista neutra.
	let visor: string | null = null;
	try {
		visor = (await usuarioOpcional(c))?.userId ?? null;
	} catch {
		visor = null;
	}
	return contarRed(String(ctx.params['username']), visor);
});
