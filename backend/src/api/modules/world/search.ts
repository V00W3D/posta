// TYPE: Functional
// ROLE: Endpoints GET /buscar/personas y /buscar/grupos (búsqueda por texto).
// RESPONSIBILITY: Declarar sus contratos y buscar usuarios/grupos por texto.
// MAIN OPERATION: searchPeople/searchGroups are ready Hono apps answering the contracts.

import * as v from 'valibot';
import { and, eq, ilike, or, sql } from 'drizzle-orm';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { groups } from '../../../schema/groups.ts';
import { fetchSettingsFor } from '../auth/settings.ts';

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
