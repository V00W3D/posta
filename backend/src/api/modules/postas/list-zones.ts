// TYPE: Functional
// ROLE: Endpoint GET /zonas (public zone catalog).
// RESPONSIBILITY: Declaring its own contract and listing the zones.
// MAIN OPERATION: listZones is a ready Hono app answering the contract.

import * as v from 'valibot';
import { listarZonas } from '../../../modules/postas/services/zona.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public (no guards), nothing enters,
 * answers the zone list, cached in public for 5 minutes.
 */
export const ListZonesContract = {
	path: '/zonas',
	method: 'GET',
	summary: 'List the published zones.',
	tags: ['catalogs'],
	guards: [],
	I: [],
	O: v.array(v.unknown()),
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'zone list', answers: [{ slug: 'centro' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /zonas.
 * Mount it with `app.route('/', listZones)`.
 */
export const listZones = defineEndpoint(ListZonesContract, async () => {
	// Native service read: one listing, no inputs, no caller.
	return listarZonas();
});
