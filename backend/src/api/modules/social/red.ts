// TYPE: Functional
// ROLE: Red y descubrimiento: grafo sigue/seguidos y cuentas sugeridas.
// RESPONSIBILITY: Contadores de red, resolución de usuario y sugeridos.
// DEFINES: ver marcadores por bloque.
import { CANAL_LABELS } from '../../../contracts/canales.ts';
import { UsernameSchema } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { links } from '../../../schema/social.ts';
import { Contract } from '../../contract.ts';
import { optionalUser, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { profileVisibleTo } from '../../visibility.ts';
import { fetchSettingsFor } from '../auth/settings.ts';
import { canalesByAuthors, canalesOfInteractions } from '../posts/feed-search.ts';
import { visibleAttributesByUser } from '../world/attributes.ts';
import { blockedBetween, blockedWith, mutedIds } from './bloqueos.ts';
import { and, count, eq, ne, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── network.ts:  Contadores y listas de la red sigue/seguidos. ──
const objetivoVivo = async (username: string): Promise<{ id: string; username: string; visibilidad: string }> => {
	const rows = await orm()
		.select({ id: users.id, username: users.username, visibilidad: users.visibility })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: rows[0].id, username: rows[0].username, visibilidad: rows[0].visibilidad ?? 'publico' };
}

// La red privada solo la ve quien la sigue (PRIV-01): dueño siempre, perfil
// privado nadie más, seguidores solo seguidores. Bloqueo en cualquier sentido → 404.
const redVisiblePara = async (viewerId: string | null, objetivo: { id: string; visibilidad: string }): Promise<void> => {
	if (viewerId && viewerId !== objetivo.id) {
		if (await blockedBetween(viewerId, objetivo.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (viewerId === objetivo.id) return;
	if (!(await profileVisibleTo(viewerId, { id: objetivo.id, visibilidad: objetivo.visibilidad })))
		throw new HTTPException(404, { message: 'No encontrado' });
}

/**
 * Cuenta seguidores y seguidos visibles para el visor (excluye bloqueados y respeta privacidad).
 * @param username Objetivo.
 * @param viewerId Visor o null.
 * @returns Conteos {seguidores, seguidos}.
 * @throws HTTPException 404 si no visible.
 */
/** Símbolo exportado `countNetwork`. */
export const countNetwork = async (username: string, viewerId: string | null = null): Promise<{ seguidores: number; seguidos: number }> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(viewerId, obj);
	const excluidos = viewerId ? await blockedWith(viewerId) : new Set<string>();
	const excl = [...excluidos];
	// Un solo round-trip: dos conteos agrupados sobre sigue/aceptado con el otro
	// extremo vivo (deleted=false) y fuera de bloqueados del visor.
	const base = [eq(links.type, 'sigue'), eq(links.status, 'aceptado'), eq(users.deleted, false)] as const;
	const condSeguidores = excl.length > 0
		? and(...base, eq(links.destinationId, obj.id), eq(users.id, links.originId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(links.destinationId, obj.id), eq(users.id, links.originId));
	const condSeguidos = excl.length > 0
		? and(...base, eq(links.originId, obj.id), eq(users.id, links.destinationId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(links.originId, obj.id), eq(users.id, links.destinationId));
	const rows = await orm()
		.select({ seguidores: sql<number>`count(*) filter (where ${links.destinationId} = ${obj.id})`, seguidos: sql<number>`count(*) filter (where ${links.originId} = ${obj.id})` })
		.from(links)
		.innerJoin(users, sql`${users.id} = case when ${links.destinationId} = ${obj.id} then ${links.originId} else ${links.destinationId} end`)
		.where(or(condSeguidores, condSeguidos))
		.limit(1);
	const f = rows[0];
	return { seguidores: Number(f?.seguidores ?? 0), seguidos: Number(f?.seguidos ?? 0) };
}

/**
 * Lista un lado de la red (seguidores|seguidos) con paginado y filtros de privacidad/bloqueo.
 * @param username Objetivo.
 * @param lado Qué lado listar.
 * @param viewerId Visor o null.
 * @param limit Cuántos traer.
 * @param offset Desde dónde.
 * @returns Perfiles públicos de cada renglón.
 * @throws HTTPException 404 si no visible.
 */
/** Símbolo exportado `listNetwork`. */
export const listNetwork = async (
	username: string,
	lado: 'seguidores' | 'seguidos',
	viewerId: string | null,
	limit: number,
	offset: number
): Promise<Array<{ username: string; foto_url: string | null; bio: string | null; tipo_cuenta: string }>> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(viewerId, obj);
	const excluidos = viewerId ? await blockedWith(viewerId) : new Set<string>();
	const excl = [...excluidos];
	const col = lado === 'seguidores' ? links.originId : links.destinationId;
	const fija = lado === 'seguidores' ? links.destinationId : links.originId;
	// Filtro en SQL (bajas + bloqueados) antes de paginar: total y página coherentes, orden estable.
	const conds = [eq(links.type, 'sigue'), eq(links.status, 'aceptado'), eq(fija, obj.id), eq(users.id, col), eq(users.deleted, false)];
	if (excl.length > 0) conds.push(sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`);
	const rows = await orm()
		.select({ username: users.username, photoUrl: users.photoUrl, bio: users.bio, accountType: users.accountType })
		.from(links)
		.innerJoin(users, eq(users.id, col))
		.where(and(...conds))
		.orderBy(users.username)
		.limit(limit)
		.offset(offset);
	const out = rows.map((f) => ({ username: f.username, foto_url: f.photoUrl, bio: f.bio, tipo_cuenta: f.accountType }));
	return out;
}

// ── get-counters.ts:  Endpoint GET /usuarios/:username/contadores (red counters). ──
/**
 * The contract removes all doubt: public read, answers both counters.
 */
export const GetCountersContract = {
	path: '/usuarios/:username/contadores',
	method: 'GET',
	summary: 'Count the followers and following of a user.',
	tags: ['social'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'contadores', answers: { seguidores: 0, seguidos: 0 } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/contadores.
 * Mount it with `app.route('/', getCounters)`.
 */
export const getCounters = defineEndpoint(GetCountersContract, async (ctx, c) => {
	// Lectura pública: sin sesión el servicio aplica la vista neutra.
	let visor: string | null = null;
	try {
		visor = (await optionalUser(c))?.userId ?? null;
	} catch {
		visor = null;
	}
	return countNetwork(String(ctx.params['username']), visor);
});

// ── resolve.ts:  Resolución de username vivo a id. ──
/** Símbolo exportado `resolveUser`. */
export const resolveUser = async (username: string): Promise<{ id: string }> => {
	const rows = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: rows[0].id };
};

// ── suggest-accounts.ts:  Endpoint GET /suggestions/cuentas (afinidades sin enganche). ──
/**
 * El contrato no deja dudas: lectura con sesión, sin paginado,
 * responde hasta 3 suggestions con reason breve.
 */
/** Símbolo exportado `SuggestAccountsContract`. */
export const SuggestAccountsContract = {
	path: '/suggestions/cuentas',
	method: 'GET',
	summary: 'Sugerir hasta 3 cuentas afines para seguir.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'suggestions', answers: { suggestions: [] } }]
} satisfies Contract;

type Suggestion = { username: string; photo_url: string | null; bio: string | null; reason: string };

/**
 * Afinidad sin enganche: atributos visibleOnes en común primero,
 * luego canales de mis interacciones. Nada de permanencia ni clics.
 * @param meId Quien pide.
 * @returns Hasta 3 suggestions con reason breve.
 */
const rankSuggestions = async (meId: string): Promise<Suggestion[]> => {
	const excluded = await blockedWith(meId);
	const muted = await mutedIds(meId);
	const followed = await orm()
		.select({ id: links.destinationId })
		.from(links)
		.where(and(eq(links.originId, meId), eq(links.type, 'sigue')));
	const skipped = new Set<string>([...excluded, ...muted, ...followed.map((f) => f.id), meId]);
	// Candidatas visibleOnes: alive; el filtro de búsqueda y red se aplica abajo.
	const candidates = await orm()
		.select({ id: users.id, username: users.username, photoUrl: users.photoUrl, bio: users.bio })
		.from(users)
		.where(and(eq(users.deleted, false), ne(users.id, meId)))
		.orderBy(users.username)
		.limit(60);
	const alive = candidates.filter((c) => !skipped.has(c.id));
	if (alive.length === 0) return [];
	// Fuera de búsqueda (aparece_en_busqueda=false) no se sugiere.
	let hidden = new Set<string>();
	try {
		const settingsMap = await fetchSettingsFor(alive.map((c) => c.id));
		hidden = new Set([...settingsMap.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
	} catch { /* sin ajustes = aparece */ }
	const visibleOnes = alive.filter((c) => !hidden.has(c.id));
	if (visibleOnes.length === 0) return [];
	// Mis canales: donde guardé, adherí o reaccioné (agregado, no listado).
	const myCanales = await canalesOfInteractions(meId);
	const ids = [meId, ...visibleOnes.map((c) => c.id)];
	const byUser = await visibleAttributesByUser(ids);
	const myAttributes = byUser.get(meId) ?? [];
	const myPairs = new Set(myAttributes.map((a) => `${a.clave}:${a.valor}`));
	// Canales por candidata (sus postas alive) para el segundo criterio.
	const canalesByAuthor = await canalesByAuthors(visibleOnes.map((c) => c.id));
	const scored = visibleOnes.map((c) => {
		const theirs = byUser.get(c.id) ?? [];
		const shared = theirs.filter((a) => myPairs.has(`${a.clave}:${a.valor}`));
		const susCanales = canalesByAuthor.get(c.id) ?? new Set<string>();
		let crosses = 0;
		for (const k of susCanales) if (myCanales.has(k)) crosses += 1;
		let reason = 'Cuenta afín para seguir';
		if (shared.length > 0) reason = `También ${shared[0]!.clave.replaceAll('_', ' ')} ${shared[0]!.valor}`;
		else if (crosses > 0) {
			const firstOne = [...susCanales].find((k) => myCanales.has(k));
			reason = `Publica en ${firstOne && firstOne in CANAL_LABELS ? CANAL_LABELS[firstOne as keyof typeof CANAL_LABELS] : 'canales que te interesan'}`;
		}
		return { c, shared: shared.length, crosses, reason };
	});
	scored.sort((a, b) => b.shared - a.shared || b.crosses - a.crosses || String(a.c.username).localeCompare(String(b.c.username)));
	return scored.slice(0, 3).map((p) => ({ username: p.c.username, photo_url: p.c.photoUrl, bio: p.c.bio, reason: p.reason }));
};

/**
 * Ready Hono app answering GET /suggestions/cuentas.
 * Mount it with `app.route('/', suggestAccounts)`.
 */
export const suggestAccounts = defineEndpoint(SuggestAccountsContract, async (ctx) => {
	// La guarda de sesión ya corrió: sin llamante esto nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const suggestions = await rankSuggestions(ctx.user.userId);
	return { suggestions };
});
