// TYPE: Functional
// ROLE: Endpoint GET /sugerencias/cuentas (afinidades sin enganche).
// RESPONSIBILITY: Declarar su contrato y sugerir hasta 3 cuentas no seguidas.
// MAIN OPERATION: suggestAccounts is a ready Hono app answering the contract.

import * as v from 'valibot';
import { and, eq, ne, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { requireSession } from '../../middleware/auth.ts';
import { blockedWith, mutedIds } from './common.ts';
import { visibleAttributesByUser } from '../world/common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { categories, links, postInteractions, posts, users } from '../../../schema.ts';

/**
 * El contrato no deja dudas: lectura con sesión, sin paginado,
 * responde hasta 3 sugerencias con motivo breve.
 */
/** Símbolo exportado `SuggestAccountsContract`. */
export const SuggestAccountsContract = {
	path: '/sugerencias/cuentas',
	method: 'GET',
	summary: 'Sugerir hasta 3 cuentas afines para seguir.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'sugerencias', answers: { sugerencias: [] }, code: 200 }]
} satisfies Contract;

type Suggestion = { username: string; foto_url: string | null; bio: string | null; motivo: string };

/**
 * Afinidad sin enganche: atributos visibles en común primero,
 * luego categorías de mis interacciones. Nada de permanencia ni clics.
 * @param meId Quien pide.
 * @returns Hasta 3 sugerencias con motivo breve.
 */
const rankSuggestions = async (meId: string): Promise<Suggestion[]> => {
	const excluidos = await blockedWith(meId);
	const silenciados = await mutedIds(meId);
	const seguidos = await orm()
		.select({ id: links.destinationId })
		.from(links)
		.where(and(eq(links.originId, meId), eq(links.type, 'sigue')));
	const fuera = new Set<string>([...excluidos, ...silenciados, ...seguidos.map((f) => f.id), meId]);
	// Candidatas visibles: vivas; el filtro de búsqueda y red se aplica abajo.
	const candidatas = await orm()
		.select({ id: users.id, username: users.username, photoUrl: users.photoUrl, bio: users.bio })
		.from(users)
		.where(and(eq(users.deleted, false), ne(users.id, meId)))
		.orderBy(users.username)
		.limit(60);
	const vivas = candidatas.filter((c) => !fuera.has(c.id));
	if (vivas.length === 0) return [];
	// Fuera de búsqueda (aparece_en_busqueda=false) no se sugiere.
	let ocultas = new Set<string>();
	try {
		const { fetchSettingsFor } = await import('../auth/settings.ts');
		const ajm = await fetchSettingsFor(vivas.map((c) => c.id));
		ocultas = new Set([...ajm.entries()].filter(([, a]) => !a.aparece_en_busqueda).map(([id]) => id));
	} catch { /* sin ajustes = aparece */ }
	const visibles = vivas.filter((c) => !ocultas.has(c.id));
	if (visibles.length === 0) return [];
	// Mis categorías: donde guardé, adherí o reaccioné (vía postas, no enganche).
	const mias = await orm()
		.select({ categoriaId: posts.categoryId })
		.from(postInteractions)
		.innerJoin(posts, eq(posts.id, postInteractions.postId))
		.where(eq(postInteractions.userId, meId))
		.limit(500);
	const misCategorias = new Set(mias.map((m) => m.categoriaId));
	const ids = [meId, ...visibles.map((c) => c.id)];
	const porUsuario = await visibleAttributesByUser(ids);
	const misAtributos = porUsuario.get(meId) ?? [];
	const misPares = new Set(misAtributos.map((a) => `${a.clave}:${a.valor}`));
	// Categorías por candidata (sus postas vivas) para el segundo criterio.
	const autoras = await orm()
		.select({ authorId: posts.authorId, categoriaId: posts.categoryId })
		.from(posts)
		.where(and(eq(posts.deleted, false), sql`${posts.authorId} IN (${sql.join(visibles.map((c) => sql`${c.id}::uuid`), sql`, `)})`))
		.limit(1000);
	const catPorAutora = new Map<string, Set<string>>();
	for (const f of autoras) {
		const s = catPorAutora.get(f.authorId) ?? new Set<string>();
		s.add(f.categoriaId);
		catPorAutora.set(f.authorId, s);
	}
	const slugs = new Map<string, string>();
	try {
		const cats = await orm().select({ id: categories.id, slug: categories.slug }).from(categories);
		for (const c of cats) slugs.set(c.id, c.slug);
	} catch { /* sin catálogo = motivo genérico */ }
	const puntuadas = visibles.map((c) => {
		const suyos = porUsuario.get(c.id) ?? [];
		const comunes = suyos.filter((a) => misPares.has(`${a.clave}:${a.valor}`));
		const cats = catPorAutora.get(c.id) ?? new Set<string>();
		let cruces = 0;
		for (const k of cats) if (misCategorias.has(k)) cruces += 1;
		let motivo = 'Cuenta afín para seguir';
		if (comunes.length > 0) motivo = `También ${comunes[0]!.clave.replaceAll('_', ' ')} ${comunes[0]!.valor}`;
		else if (cruces > 0) {
			const primera = [...cats].find((k) => misCategorias.has(k));
			motivo = `Publica en ${primera ? (slugs.get(primera) ?? 'categorías que te interesan') : 'categorías que te interesan'}`;
		}
		return { c, comunes: comunes.length, cruces, motivo };
	});
	puntuadas.sort((a, b) => b.comunes - a.comunes || b.cruces - a.cruces || String(a.c.username).localeCompare(String(b.c.username)));
	return puntuadas.slice(0, 3).map((p) => ({ username: p.c.username, foto_url: p.c.photoUrl, bio: p.c.bio, motivo: p.motivo }));
};

/**
 * Ready Hono app answering GET /sugerencias/cuentas.
 * Mount it with `app.route('/', suggestAccounts)`.
 */
export const suggestAccounts = defineEndpoint(SuggestAccountsContract, async (ctx) => {
	// La guarda de sesión ya corrió: sin llamante esto nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const sugerencias = await rankSuggestions(ctx.user.userId);
	return { sugerencias };
});
