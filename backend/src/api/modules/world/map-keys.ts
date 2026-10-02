// TYPE: Functional
// ROLE: Endpoint GET /mapa/claves (distinct map keys with plot counts).
// RESPONSIBILITY: Declaring its contract and answering via clavesDelMapa.
// MAIN OPERATION: mapKeys is a ready Hono app answering the contract.

import * as v from 'valibot';
import { clavesDelMapa } from '../../../modules/world/atributos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public key catalog with plot counts.
 */
export const MapKeysContract = {
	path: '/mapa/claves',
	method: 'GET',
	summary: 'List distinct map keys with plot counts.',
	tags: ['world'],
	guards: [],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'claves', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mapa/claves.
 * Mount it with `app.route('/', mapKeys)`.
 */
export const mapKeys = defineEndpoint(MapKeysContract, async () => clavesDelMapa());
