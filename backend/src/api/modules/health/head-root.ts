// TYPE: Functional
// ROLE: Endpoint HEAD / (liveness probe, empty body, no-store).
// RESPONSIBILITY: Declaring its own contract and answering HEAD empty.
// MAIN OPERATION: headRoot is a ready Hono app answering the contract.

import * as v from 'valibot';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public HEAD liveness, empty 200, no-store.
 */
export const HeadRootContract = {
	path: '/',
	method: 'HEAD',
	summary: 'Liveness probe (empty answer).',
	tags: ['health'],
	guards: [],
	I: [],
	O: v.unknown(),
	cache: 'no-store',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'vivo', answers: null, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering HEAD /.
 * Mount it with `app.route('/', headRoot)`.
 */
export const headRoot = defineEndpoint(HeadRootContract, async () => {
	// Sin cuerpo por definición de HEAD: solo el 200 vacío con no-store.
	return { status: 200 };
});
