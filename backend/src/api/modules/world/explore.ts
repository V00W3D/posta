// TYPE: Functional
// ROLE: Explore: global board and people/group search.
// RESPONSIBILITY: Global feed and text search for people and groups.
// DEFINES: ver marcadores por bloque.
import { isCanal } from '../../../contracts/canales.ts';
import { SEARCH_LIMITS } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { groups } from '../../../schema/groups.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { fetchSettingsFor } from '../auth/settings.ts';
import { searchPosts } from '../posts/reading.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import * as v from 'valibot';

// ── feed.ts:  Endpoint GET /feed (global board with offset pagination). ──
/** Número de filtro (?precio_min=100): NaN/negativo es "sin filtro". */
const numFiltro = (raw: string | undefined): number | null => {
	const t = (raw ?? '').trim().replace(',', '.');
	if (!t) return null;
	const n = Number(t);
	return Number.isFinite(n) && n >= 0 ? n : null;
};

const RejectedZone = v.optional(
	v.pipe(v.unknown(), v.check((x) => x === undefined, 'zona: campo desconocido: zona'))
);

const FeedQuery = v.object({
	q: v.optional(v.string()),
	/** Canal (?canal=mercado o ?canales=mercado,eventos). */
	canal: v.optional(v.string()),
	canales: v.optional(v.string()),
	autor: v.optional(v.string()),
	grupo: v.optional(v.string()),
	desde: v.optional(v.string()),
	hasta: v.optional(v.string()),
	atributo_clave: v.optional(v.string()),
	atributo_valor: v.optional(v.string()),
	operacion: v.optional(v.string()),
	lugar: v.optional(v.string()),
	foto: v.optional(v.picklist(['1', 'true', 'si', 'sí'])),
	precio_min: v.optional(v.string()),
	precio_max: v.optional(v.string()),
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
	examples: [{ title: 'primer feed', answers: [{ id: '0f3b2a1e-...' }] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /feed.
 * Mount it with `app.route('/', feed)`.
 */
export const feed = defineEndpoint(FeedContract, async (ctx, c) => {
	// Llamador opcional: el feed es público, el servicio personaliza si lo conoce.
	const page = ctx.page as OffsetPage;
	const q = ctx.query as Record<string, string | undefined>;
	const canales = `${q['canal'] ?? ''},${q['canales'] ?? ''}`.split(',').map((s) => s.trim()).filter((s) => isCanal(s) && s.length <= SEARCH_LIMITS.slugCategoria.max);
	const me = await optionalUser(c);
	const { rows, total } = await searchPosts(
		{
			text: q['q']?.trim() || null,
			canales,
			autor: q['autor']?.trim() || null,
			grupo: q['grupo']?.trim() || null,
			desde: q['desde']?.trim() || null,
			hasta: q['hasta']?.trim() || null,
			atributoKey: q['atributo_clave']?.trim() || null,
			atributoValor: q['atributo_valor']?.trim() || null,
			operacion: q['operacion']?.trim() || null,
			lugar: q['lugar']?.trim() || null,
			withPhoto: q['foto'] != null,
			precioMin: numFiltro(q['precio_min']),
			precioMax: numFiltro(q['precio_max']),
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

// ── search.ts:  Endpoints GET /buscar/personas y /buscar/grupos (búsqueda por texto). ──
const SearchQuery = v.object({ q: v.string() });

/**
 * El contrato no deja dudas: lectura pública, ?q= requerido,
 * responde hasta 20 filas (sin paginado: es un buscador, no un listado).
 */
/** Símbolo exportado `SearchPeopleContract`. */
export const SearchPeopleContract = {
	path: '/buscar/personas',
	method: 'GET',
	summary: 'Search users by username.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: SearchQuery }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'personas', answers: [] }]
} satisfies Contract;

/** Símbolo exportado `SearchGroupsContract`. */
export const SearchGroupsContract = {
	path: '/buscar/grupos',
	method: 'GET',
	summary: 'Search groups by name or slug.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: SearchQuery }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'grupos', answers: [] }]
} satisfies Contract;

/**
 * Personas visibles cuyo username contiene q (sin los ocultos de búsqueda).
 * @param raw Texto crudo de ?q=.
 * @returns Hasta 20 filas { username, foto_url, bio }.
 */
const findPeople = async (raw: string): Promise<unknown[]> => {
	const q = raw.trim().slice(0, 60);
	if (!q) return [];
	const like = `%${q}%`;
	const tsQuery = sql`plainto_tsquery('spanish', ${q})`;
	const rows = await orm()
		.select({ id: users.id, username: users.username, photoUrl: users.photoUrl, bio: users.bio })
		.from(users)
		.where(and(eq(users.deleted, false), sql`("users"."busqueda" @@ ${tsQuery} OR ${users.username} ILIKE ${like})`))
		.orderBy(sql`ts_rank("users"."busqueda", ${tsQuery}) DESC`, users.username)
		.limit(20);
	// Fuera de búsqueda (aparece_en_busqueda=false) no aparece.
	let hidden = new Set<string>();
	try {
		const settingsMap = await fetchSettingsFor(rows.map((r) => r.id));
		hidden = new Set([...settingsMap.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
	} catch { /* sin ajustes = aparece */ }
	return rows
		.filter((r) => !hidden.has(r.id))
		.map((r) => ({ username: r.username, foto_url: r.photoUrl, bio: r.bio }));
};

/**
 * Grupos activos cuyo nombre o slug contiene q.
 * @param raw Texto crudo de ?q=.
 * @returns Hasta 20 filas { slug, nombre, foto_url }.
 */
const findGroups = async (raw: string): Promise<unknown[]> => {
	const q = raw.trim().slice(0, 60);
	if (!q) return [];
	const like = `%${q}%`;
	const tsQuery = sql`plainto_tsquery('spanish', ${q})`;
	const rows = await orm()
		.select({ slug: groups.slug, name: groups.name, photoUrl: groups.photoUrl })
		.from(groups)
		.where(and(eq(groups.deleted, false), sql`("grupos"."busqueda" @@ ${tsQuery} OR ${groups.name} ILIKE ${like} OR ${groups.slug} ILIKE ${like})`))
		.orderBy(sql`ts_rank("grupos"."busqueda", ${tsQuery}) DESC`, groups.name)
		.limit(20);
	return rows.map((r) => ({ slug: r.slug, nombre: r.name, foto_url: r.photoUrl }));
};

/**
 * Ready Hono app answering GET /buscar/personas.
 * Mount it with `app.route('/', searchPeople)`.
 */
export const searchPeople = defineEndpoint(SearchPeopleContract, async (ctx) => {
	const q = ctx.query as Record<string, string | undefined>;
	return findPeople(q['q'] ?? '');
});

/**
 * Ready Hono app answering GET /buscar/grupos.
 * Mount it with `app.route('/', searchGroups)`.
 */
export const searchGroups = defineEndpoint(SearchGroupsContract, async (ctx) => {
	const q = ctx.query as Record<string, string | undefined>;
	return findGroups(q['q'] ?? '');
});
