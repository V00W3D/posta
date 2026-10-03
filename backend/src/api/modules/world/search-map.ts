// TYPE: Functional
// ROLE: Endpoint GET /mapa/buscar (grouped map search by occupant box).
// RESPONSIBILITY: Declaring its contract and answering via searchPosts grouped by author.
// MAIN OPERATION: searchMap is a ready Hono app answering the contract.

import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { groups, plots, users } from '../../../schema.ts';
import { searchPosts } from '../posts/common.ts';
import { limit } from '../../middleware/limits.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract, OffsetPage } from '../../contract.ts';
import { ATTRIBUTE_LIMITS, SEARCH_LIMITS, ACCOUNT_LIMITS } from 'posta-shared';

const MapSearchQuery = v.object({
	q: v.optional(v.pipe(v.string(), v.maxLength(SEARCH_LIMITS.q.max, 'q: hasta 80 caracteres'))),
	attr: v.optional(v.pipe(v.string(), v.maxLength(ATTRIBUTE_LIMITS.clave.max + 1 + ATTRIBUTE_LIMITS.valor.max, 'attr: formato clave:valor'))),
	clave: v.optional(v.pipe(v.string(), v.maxLength(ATTRIBUTE_LIMITS.clave.max, 'clave: hasta 30'))),
	valor: v.optional(v.pipe(v.string(), v.maxLength(ATTRIBUTE_LIMITS.valor.max, 'valor: hasta 30'))),
	categoria: v.optional(v.string()),
	zona: v.optional(v.string())
});

type FilaPosta = { id: string; titulo: string; author_id: string; author_username: string };

/**
 * The contract removes all doubt: public grouped search (rate-limited),
 * offset page (feed caps 20/50), grouped by occupant box.
 */
export const SearchMapContract = {
	path: '/mapa/buscar',
	method: 'GET',
	summary: 'Search the map grouped by occupant box.',
	tags: ['world'],
	guards: [limit('mapa_buscar')],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'query', schema: MapSearchQuery }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 429: 'Cupo agotado' },
	examples: [{ title: 'buscar', answers: { resultados: [] }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mapa/buscar.
 * Mount it with `app.route('/', searchMap)`.
 */
export const searchMap = defineEndpoint(SearchMapContract, async (ctx, c) => {
	// Lógica idéntica al handler viejo: filtra, agrupa por autor y pagina.
	const page = ctx.page as OffsetPage;
	const query = ctx.query as Record<string, string | undefined>;
	const texto = (query['q'] ?? '').trim() || null;
	let clave = (query['clave'] ?? '').trim() || null;
	let valor = (query['valor'] ?? '').trim() || null;
	const crudoAttr = (query['attr'] ?? '').trim();
	if (crudoAttr) {
		const { HTTPException } = await import('hono/http-exception');
		const idx = crudoAttr.indexOf(':');
		if (idx <= 0) throw new HTTPException(400, { message: 'Datos inválidos: attr: formato clave:valor', cause: { field: 'attr' } });
		clave = crudoAttr.slice(0, idx).trim() || null;
		valor = crudoAttr.slice(idx + 1).trim() || null;
		if (!clave || clave.length > ATTRIBUTE_LIMITS.clave.max || (valor && valor.length > ATTRIBUTE_LIMITS.valor.max))
			throw new HTTPException(400, { message: 'Datos inválidos: attr: formato clave:valor', cause: { field: 'attr' } });
	}
	const slugs = (query['categoria'] ?? '').split(',').map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= SEARCH_LIMITS.slugCategoria.max);
	const me = await optionalUser(c);
	const { filas, total } = await searchPosts(
		{ texto, categories: slugs, zona: (query['zona'] ?? '').trim() || null, atributoClave: clave, atributoValor: valor, orden: 'nuevas' },
		me?.userId ?? null, page.limit, page.offset
	);
	const lista = filas as unknown as FilaPosta[];
	try {
		const { fetchSettingsFor } = await import('../auth/settings.ts');
		const { isFollower } = await import('../../visibility.ts');
		const ajm = await fetchSettingsFor([...new Set(lista.map((p) => p.author_id))]);
		const fuera = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		for (const [id, a] of ajm.entries()) {
			if (!a.cuenta_privada || fuera.has(id)) continue;
			if (me?.userId === id) continue;
			if (me?.userId && (await isFollower(me.userId, id))) continue;
			fuera.add(id);
		}
		if (fuera.size > 0) for (let i = lista.length - 1; i >= 0; i--) if (fuera.has(lista[i]!.author_id)) lista.splice(i, 1);
	} catch { /* sin ajustes = aparece */ }
	const porAutor = new Map<string, FilaPosta[]>();
	for (const p of lista) {
		const g = porAutor.get(p.author_id);
		if (g) g.push(p);
		else porAutor.set(p.author_id, [p]);
	}
	const ids = [...porAutor.keys()];
	const plotByAuthor = new Map<string, { x: number; y: number }>();
	if (ids.length > 0) {
		const inSql = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
		const filasP = await orm().select({ ocupanteId: plots.occupantId, x: plots.x, y: plots.y }).from(plots)
			.where(and(eq(plots.status, 'ocupada'), sql`${plots.occupantId} IN (${inSql})`));
		for (const f of filasP) {
			if (f.ocupanteId == null) continue;
			plotByAuthor.set(f.ocupanteId, { x: f.x, y: f.y });
		}
	}
	type Grupo = { plot: { x: number; y: number } | null; ocupante: string; n_coincidencias: number; top_postas: Array<{ id: string; titulo: string }> };
	const resultados: Grupo[] = [...porAutor.entries()].map(([autorId, ps]) => ({
		plot: plotByAuthor.get(autorId) ?? null, ocupante: ps[0]!.author_username, n_coincidencias: ps.length,
		top_postas: ps.slice(0, 3).map((p) => ({ id: p.id, titulo: p.titulo }))
	}));
	if (texto && new RegExp(`^[a-zA-Z0-9_.-]{${ACCOUNT_LIMITS.username.min},${ACCOUNT_LIMITS.username.max}}$`).test(texto)) {
		const ya = new Set(resultados.map((r) => r.ocupante.toLowerCase()));
		if (!ya.has(texto.toLowerCase())) {
			const [u] = await orm().select({ id: users.id, username: users.username }).from(users)
				.where(sql`lower(${users.username}) = lower(${texto}) AND ${users.deleted} = false`).limit(1);
			if (u) {
				let oculto = false;
				if (me?.userId && me.userId !== u.id) {
					const { blockedBetween } = await import('../social/common.ts');
					oculto = await blockedBetween(me.userId, u.id);
				}
				if (!oculto && me?.userId !== u.id) {
					const { fetchSettings } = await import('../auth/settings.ts');
					const aj = await fetchSettings(u.id);
					oculto = !aj.aparece_en_busqueda;
					if (!oculto && aj.cuenta_privada && me?.userId) {
						const { isFollower } = await import('../../visibility.ts');
						oculto = !(await isFollower(me.userId, u.id));
					} else if (!oculto && aj.cuenta_privada) oculto = true;
				}
				if (!oculto) {
					const [par] = await orm().select({ x: plots.x, y: plots.y }).from(plots)
						.where(and(eq(plots.occupantId, u.id), eq(plots.status, 'ocupada'))).limit(1);
					resultados.unshift({ plot: par ? { x: par.x, y: par.y } : null, ocupante: u.username, n_coincidencias: 0, top_postas: [] });
				}
			} else {
				const [g] = await orm().select({ id: groups.id, slug: groups.slug }).from(groups)
					.where(sql`lower(${groups.slug}) = lower(${texto}) AND ${groups.deleted} = false`).limit(1);
				if (g) {
					const [par] = await orm().select({ x: plots.x, y: plots.y }).from(plots)
						.where(and(eq(plots.occupantId, g.id), eq(plots.status, 'ocupada'))).limit(1);
					resultados.unshift({ plot: par ? { x: par.x, y: par.y } : null, ocupante: g.slug, n_coincidencias: 0, top_postas: [] });
				}
			}
		}
	}
	const nPostas = lista.length;
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return { resultados, n_postas: nPostas, n_cajas: resultados.length };
});
