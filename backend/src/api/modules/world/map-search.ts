// TYPE: Functional
// ROLE: Endpoints GET /mapa/buscar + /mapa/claves + /mapa/valores.
// RESPONSIBILITY: Declaring each map-search contract and answering via services.
// MAIN OPERATION: searchMap (+mapKeys, mapValues) are ready Hono apps.

import * as v from 'valibot';
import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { grupos, parcelas, users } from '../../../schema.ts';
import { buscarPostas } from '../../../modules/postas/services/buscar.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { clavesDelMapa, valoresDelMapa } from '../../../modules/world/atributos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract, OffsetPage } from '../../contract.ts';
import { ATRIBUTO_LIMITS, BUSQUEDA_LIMITS, CUENTA_LIMITS } from 'posta-shared';

const MapSearchQuery = v.object({
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres'))),
	attr: v.optional(v.pipe(v.string(), v.maxLength(ATRIBUTO_LIMITS.clave.max + 1 + ATRIBUTO_LIMITS.valor.max, 'attr: formato clave:valor'))),
	clave: v.optional(v.pipe(v.string(), v.maxLength(ATRIBUTO_LIMITS.clave.max, 'clave: hasta 30'))),
	valor: v.optional(v.pipe(v.string(), v.maxLength(ATRIBUTO_LIMITS.valor.max, 'valor: hasta 30'))),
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
	guards: [limitar('mapa_buscar')],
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
		if (!clave || clave.length > ATRIBUTO_LIMITS.clave.max || (valor && valor.length > ATRIBUTO_LIMITS.valor.max))
			throw new HTTPException(400, { message: 'Datos inválidos: attr: formato clave:valor', cause: { field: 'attr' } });
	}
	const slugs = (query['categoria'] ?? '').split(',').map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= BUSQUEDA_LIMITS.slugCategoria.max);
	const me = await usuarioOpcional(c);
	const { filas, total } = await buscarPostas(
		{ texto, categorias: slugs, zona: (query['zona'] ?? '').trim() || null, atributoClave: clave, atributoValor: valor, orden: 'nuevas' },
		me?.userId ?? null, page.limit, page.offset
	);
	const lista = filas as unknown as FilaPosta[];
	try {
		const { leerAjustesDe } = await import('../../../modules/privacidad/ajustes.ts');
		const { esSeguidor } = await import('../../../modules/privacidad/visibilidad.ts');
		const ajm = await leerAjustesDe([...new Set(lista.map((p) => p.author_id))]);
		const fuera = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
		for (const [id, a] of ajm.entries()) {
			if (!a.cuenta_privada || fuera.has(id)) continue;
			if (me?.userId === id) continue;
			if (me?.userId && (await esSeguidor(me.userId, id))) continue;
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
	const plots = new Map<string, { x: number; y: number }>();
	if (ids.length > 0) {
		const inSql = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
		const filasP = await orm().select({ ocupanteId: parcelas.ocupanteId, x: parcelas.x, y: parcelas.y }).from(parcelas)
			.where(and(eq(parcelas.estado, 'ocupada'), sql`${parcelas.ocupanteId} IN (${inSql})`));
		for (const f of filasP) {
			if (f.ocupanteId == null) continue;
			plots.set(f.ocupanteId, { x: f.x, y: f.y });
		}
	}
	type Grupo = { plot: { x: number; y: number } | null; ocupante: string; n_coincidencias: number; top_postas: Array<{ id: string; titulo: string }> };
	const resultados: Grupo[] = [...porAutor.entries()].map(([autorId, ps]) => ({
		plot: plots.get(autorId) ?? null, ocupante: ps[0]!.author_username, n_coincidencias: ps.length,
		top_postas: ps.slice(0, 3).map((p) => ({ id: p.id, titulo: p.titulo }))
	}));
	if (texto && new RegExp(`^[a-zA-Z0-9_.-]{${CUENTA_LIMITS.username.min},${CUENTA_LIMITS.username.max}}$`).test(texto)) {
		const ya = new Set(resultados.map((r) => r.ocupante.toLowerCase()));
		if (!ya.has(texto.toLowerCase())) {
			const [u] = await orm().select({ id: users.id, username: users.username }).from(users)
				.where(sql`lower(${users.username}) = lower(${texto}) AND ${users.deleted} = false`).limit(1);
			if (u) {
				let oculto = false;
				if (me?.userId && me.userId !== u.id) {
					const { bloqueadoEntre } = await import('../../../modules/social/vinculos.ts');
					oculto = await bloqueadoEntre(me.userId, u.id);
				}
				if (!oculto && me?.userId !== u.id) {
					const { leerAjustes } = await import('../../../modules/privacidad/ajustes.ts');
					const aj = await leerAjustes(u.id);
					oculto = !aj.aparece_en_busqueda;
					if (!oculto && aj.cuenta_privada && me?.userId) {
						const { esSeguidor } = await import('../../../modules/privacidad/visibilidad.ts');
						oculto = !(await esSeguidor(me.userId, u.id));
					} else if (!oculto && aj.cuenta_privada) oculto = true;
				}
				if (!oculto) {
					const [par] = await orm().select({ x: parcelas.x, y: parcelas.y }).from(parcelas)
						.where(and(eq(parcelas.ocupanteId, u.id), eq(parcelas.estado, 'ocupada'))).limit(1);
					resultados.unshift({ plot: par ? { x: par.x, y: par.y } : null, ocupante: u.username, n_coincidencias: 0, top_postas: [] });
				}
			} else {
				const [g] = await orm().select({ id: grupos.id, slug: grupos.slug }).from(grupos)
					.where(sql`lower(${grupos.slug}) = lower(${texto}) AND ${grupos.deleted} = false`).limit(1);
				if (g) {
					const [par] = await orm().select({ x: parcelas.x, y: parcelas.y }).from(parcelas)
						.where(and(eq(parcelas.ocupanteId, g.id), eq(parcelas.estado, 'ocupada'))).limit(1);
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
