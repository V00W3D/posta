// TYPE: Functional
// ROLE: Endpoint GET /mapa/sugerencias (map box suggestions).
// RESPONSIBILITY: Declaring its contract and answering via sugerenciasPara/sugerenciasMapa.
// MAIN OPERATION: mapSuggestions is a ready Hono app answering the contract.

import * as v from 'valibot';
import { BUSQUEDA_LIMITS } from 'posta-shared';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { sugerenciasPara } from '../../../modules/world/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const SuggestionsQuery = v.object({
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres')))
});

/**
 * The contract removes all doubt: public suggestions (grouped with q, legacy array without).
 */
export const MapSuggestionsContract = {
	path: '/mapa/sugerencias',
	method: 'GET',
	summary: 'Suggest map boxes (grouped with q, legacy without).',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: SuggestionsQuery }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'sugerencias', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mapa/sugerencias.
 * Mount it with `app.route('/', mapSuggestions)`.
 */
export const mapSuggestions = defineEndpoint(MapSuggestionsContract, async (ctx, c) => {
	// Visor opcional: sin sesión las sugerencias quedan vacías.
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	const q = String(ctx.query['q'] ?? '').trim();
	if (q) {
		const { sugerenciasMapa } = await import('../../../modules/world/sugerencias.ts');
		return sugerenciasMapa(q, viewer);
	}
	return sugerenciasPara(viewer);
});
