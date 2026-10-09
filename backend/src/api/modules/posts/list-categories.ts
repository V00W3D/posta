// TYPE: Functional
// ROLE: Endpoint GET /canales (fixed channel catalog).
// RESPONSIBILITY: Declaring its own contract (route, guards, inputs, codes,
// messages, examples) and listing the fixed channels from the contract.
// MAIN OPERATION: listCanales is a ready Hono app answering the contract.

import * as v from 'valibot';
import { CANALES, CANAL_LABELS } from '../../../contracts/canales.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** A single channel as returned by the GET. */
const CanalOutput = v.object({
	slug: v.string(),
	label_es: v.string()
});

/**
 * The contract removes all doubt: public (no guards at all), nothing enters
 * (empty I), answers a channel array, only 200 is possible.
 */
export const ListCanalesContract = {
	path: '/canales',
	method: 'GET',
	summary: 'List the fixed channel catalog.',
	tags: ['catalogs'],
	guards: [],
	I: [],
	O: v.array(CanalOutput),
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'catalog with the 6 channels',
			answers: [{ slug: 'mercado', label_es: 'Mercado' }],
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /canales.
 * Mount it with `app.route('/', listCanales)`.
 */
export const listCanales = defineEndpoint(ListCanalesContract, async () => {
	// Fixed catalog from the contract: no DB roundtrip.
	return CANALES.map((slug) => ({ slug, label_es: CANAL_LABELS[slug] }));
});
