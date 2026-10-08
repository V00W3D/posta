// TYPE: Functional
// ROLE: Endpoint GET /suggestions/cuentas (afinidades sin enganche).
// RESPONSIBILITY: Declarar su contrato y sugerir hasta 3 cuentas no seguidas.
// MAIN OPERATION: suggestAccounts is a ready Hono app answering the contract.

import * as v from 'valibot';
import { and, eq, ne } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { requireSession } from '../../middleware/auth.ts';
import { blockedWith, mutedIds } from './blocks.ts';
import { visibleAttributesByUser } from '../world/attributes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { categories } from '../../../schema/posts.ts';
import { links } from '../../../schema/social.ts';
import { users } from '../../../schema/auth.ts';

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
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'suggestions', answers: { suggestions: [] }, code: 200 }]
} satisfies Contract;

type Suggestion = { username: string; photo_url: string | null; bio: string | null; reason: string };

/**
 * Afinidad sin enganche: atributos visibleOnes en común primero,
 * luego categorías de mis interacciones. Nada de permanencia ni clics.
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
		const { fetchSettingsFor } = await import('../auth/settings.ts');
		const settingsMap = await fetchSettingsFor(alive.map((c) => c.id));
		hidden = new Set([...settingsMap.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
	} catch { /* sin ajustes = aparece */ }
	const visibleOnes = alive.filter((c) => !hidden.has(c.id));
	if (visibleOnes.length === 0) return [];
	// Mis categorías: donde guardé, adherí o reaccioné (agregado en posts/common, no listado).
	const { categoriesOfInteractions, categoriesByAuthors } = await import('../posts/feed-search.ts');
	const myCategories = await categoriesOfInteractions(meId);
	const ids = [meId, ...visibleOnes.map((c) => c.id)];
	const byUser = await visibleAttributesByUser(ids);
	const myAttributes = byUser.get(meId) ?? [];
	const myPairs = new Set(myAttributes.map((a) => `${a.clave}:${a.valor}`));
	// Categorías por candidata (sus postas alive) para el segundo criterio.
	const categoriesByAuthor = await categoriesByAuthors(visibleOnes.map((c) => c.id));
	const slugs = new Map<string, string>();
	try {
		const catalogRows = await orm().select({ id: categories.id, slug: categories.slug }).from(categories);
		for (const c of catalogRows) slugs.set(c.id, c.slug);
	} catch { /* sin catálogo = reason genérico */ }
	const scored = visibleOnes.map((c) => {
		const theirs = byUser.get(c.id) ?? [];
		const shared = theirs.filter((a) => myPairs.has(`${a.clave}:${a.valor}`));
		const catalogRows = categoriesByAuthor.get(c.id) ?? new Set<string>();
		let crosses = 0;
		for (const k of catalogRows) if (myCategories.has(k)) crosses += 1;
		let reason = 'Cuenta afín para seguir';
		if (shared.length > 0) reason = `También ${shared[0]!.clave.replaceAll('_', ' ')} ${shared[0]!.valor}`;
		else if (crosses > 0) {
			const firstOne = [...catalogRows].find((k) => myCategories.has(k));
			reason = `Publica en ${firstOne ? (slugs.get(firstOne) ?? 'categorías que te interesan') : 'categorías que te interesan'}`;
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
