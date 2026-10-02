// TYPE: Functional
// ROLE: Endpoint GET /mapa/valores (values with counts for a key).
// RESPONSIBILITY: Declaring its contract and answering via valoresDelMapa.
// MAIN OPERATION: mapValues is a ready Hono app answering the contract.

import * as v from 'valibot';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { valoresDelMapa } from '../../../modules/world/atributos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const MapValuesQuery = v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) });

/**
 * The contract removes all doubt: public values per key (rate-limited).
 */
export const MapValuesContract = {
	path: '/mapa/valores',
	method: 'GET',
	summary: 'List values with counts for a map key.',
	tags: ['world'],
	guards: [limitar('mapa_buscar')],
	I: [{ from: 'query', schema: MapValuesQuery }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 429: 'Cupo agotado' },
	examples: [{ title: 'valores', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mapa/valores.
 * Mount it with `app.route('/', mapValues)`.
 */
export const mapValues = defineEndpoint(MapValuesContract, async (ctx) => valoresDelMapa(String(ctx.query['clave'])));
