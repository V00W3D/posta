// TYPE: Functional
// ROLE: Endpoint GET /feed (global board with offset pagination).
// RESPONSIBILITY: Declaring its contract and listing the feed via searchPosts.
// MAIN OPERATION: feed is a ready Hono app answering the contract.

import * as v from 'valibot';
import { searchPosts } from '../posts/feed-search.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract, OffsetPage } from '../../contract.ts';

const RejectedZone = v.optional(
	v.pipe(v.unknown(), v.check((x) => x === undefined, 'zona: campo desconocido: zona'))
);

const FeedQuery = v.object({
	q: v.optional(v.string()),
	categoria: v.optional(v.string()),
	categorias: v.optional(v.string()),
	/** Intención (?prop=mercado): se traduce a slugs de categoría. */
	prop: v.optional(v.string()),
	props: v.optional(v.string()),
	autor: v.optional(v.string()),
	grupo: v.optional(v.string()),
	desde: v.optional(v.string()),
	hasta: v.optional(v.string()),
	atributo_clave: v.optional(v.string()),
	atributo_valor: v.optional(v.string()),
	orden: v.optional(v.picklist(['nuevas', 'vencen-pronto', 'vencen_pronto'])),
	origen: v.optional(v.picklist(['siguiendo'])),
	zone: RejectedZone,
	zona: RejectedZone
});

/**
 * The contract removes all doubt: public feed, offset page (feed caps
 * 20/50), same filters as the legacy handler, headers carry the total.
 */
export const FeedContract = {
	path: '/feed',
	method: 'GET',
	summary: 'List the global feed with filters.',
	tags: ['world'],
	guards: [],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'query', schema: FeedQuery }],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'primer feed', answers: [{ id: '0f3b2a1e-...' }], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /feed.
 * Mount it with `app.route('/', feed)`.
 */
export const feed = defineEndpoint(FeedContract, async (ctx, c) => {
	// Llamador opcional: el feed es público, el servicio personaliza si lo conoce.
	const page = ctx.page as OffsetPage;
	const q = ctx.query as Record<string, string | undefined>;
	const { SEARCH_LIMITS } = await import('../../../contracts/index.ts');
	const slugs = `${q['categoria'] ?? ''},${q['categorias'] ?? ''}`.split(',').map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= SEARCH_LIMITS.slugCategoria.max);
	const PROP_TO_SLUGS: Record<string, string[]> = { 'mercado': ['venta_oferta', 'servicio'], 'ayuda': ['ayuda_mutua', 'objetos_perdidos'], 'aviso': ['alerta_reporte', 'lugares'], 'dialogo': ['propuesta'] };
	const props = `${q['prop'] ?? ''},${q['props'] ?? ''}`.split(',').map((s) => s.trim()).filter((s) => s in PROP_TO_SLUGS);
	for (const p of props) slugs.push(...(PROP_TO_SLUGS[p] ?? []));
	const me = await optionalUser(c);
	const { rows, total } = await searchPosts(
		{
			text: q['q']?.trim() || null,
			categories: slugs,
			autor: q['autor']?.trim() || null,
			grupo: q['grupo']?.trim() || null,
			desde: q['desde']?.trim() || null,
			hasta: q['hasta']?.trim() || null,
			atributoKey: q['atributo_clave']?.trim() || null,
			atributoValor: q['atributo_valor']?.trim() || null,
			orden: q['orden'] === 'vencen_pronto' ? 'vencen-pronto' : ((q['orden'] as 'nuevas' | 'vencen-pronto' | undefined) ?? 'nuevas'),
			origen: (q['origen'] as 'siguiendo' | undefined) ?? null
		},
		me?.userId ?? null,
		page.limit,
		page.offset
	);
	// Mismos headers que el paginado() viejo: total más si queda más.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});
