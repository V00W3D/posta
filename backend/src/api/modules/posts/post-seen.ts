// TYPE: Functional
// ROLE: Vistos, hogar y guardados de postas.
// RESPONSIBILITY: Seen, viewers, homeOf, enrichSocial, saves y views.
// MAIN OPERATION: markSeen, viewersOf, enrichSocial, recordView.

import { and, eq, inArray, lt, sql } from 'drizzle-orm';
import { createHmac } from 'node:crypto';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { postInteractions } from '../../../schema/social.ts';
import { postViews, posts } from '../../../schema/posts.ts';
import { userAttributes, users } from '../../../schema/auth.ts';
import { SAVED_TYPE, interact, uninteract, respondCounts, mineResponds, reactCounts, mineReacts } from './post-react.ts';

/** Tipo de interacción para vistos. */
export const SEEN_TYPE = 'visto' as const;

/**
 * Registra el visto idempotente (false si ya estaba, true si se creó).
 * @param userId Usuario que vio. @param postId Posta vista. @returns True si se creó.
 */
export const markSeen = async (userId: string, postId: string): Promise<boolean> => {
	return interact(postId, userId, SEEN_TYPE);
}

/**
 * Quiénes vieron: usernames ordenados (solo autor; el endpoint da 403 al resto).
 * @param postId Posta. @returns Usernames que la vieron con sesión.
 */
export const viewersOf = async (postId: string): Promise<string[]> => {
	const rows = await orm()
		.select({ username: users.username })
		.from(postInteractions)
		.innerJoin(users, eq(users.id, postInteractions.userId))
		.where(and(eq(postInteractions.postId, postId), eq(postInteractions.type, SEEN_TYPE)));
	return rows.map((f) => f.username).sort();
}

// vive_en visible por lote: {authorId: valor|null} (una sola query, sin N+1).
/**
 * Vive_en visible por lote de autores.
 * @param ids Ids de autores.
 * @returns Mapa autorId → valor o null.
 */
/** Símbolo exportado `homeOf`. */
export const homeOf = async (ids: string[]): Promise<Record<string, string | null>> => {
	const out: Record<string, string | null> = {};
	for (const id of ids) out[id] = null;
	if (!ids.length) return out;
	const rows = await orm()
		.select({ userId: userAttributes.userId, valor: userAttributes.value })
		.from(userAttributes)
		.where(
			and(
				inArray(userAttributes.userId, ids),
				eq(userAttributes.key, 'vive_en'),
				eq(userAttributes.visible, true)
			)
		);
	for (const f of rows) out[f.userId] = f.valor;
	return out;
}

// Enriquece filas del feed con adhesiones, mías y vive_en (todo por lote, sin N+1).
/**
 * Enriquece filas del feed con adhesiones, propias y vive_en (por lote).
 * @param rows Filas con id y author_id.
 * @param userId Visor o null.
 * @returns Mapa postaId → extras sociales.
 */
/** Símbolo exportado `enrichSocial`. */
export const enrichSocial = async (
	rows: Array<{ id: string; author_id: string }>,
	userId: string | null
): Promise<Record<string, Record<string, unknown>>> => {
	const ids = rows.map((f) => f.id);
	const [counts, mine, homeVal, reactionCounts, reactionMine] = await Promise.all([
		respondCounts(ids),
		userId ? mineResponds(userId, ids) : Promise.resolve({} as Record<string, string[]>),
		homeOf([...new Set(rows.map((f) => f.author_id))]),
		reactCounts(ids),
		userId ? mineReacts(userId, ids) : Promise.resolve({} as Record<string, string[]>)
	]);
	const out: Record<string, Record<string, unknown>> = {};
	for (const f of rows) {
		out[f.id] = {
			adhesiones: counts[f.id] ?? {},
			mis_adhesiones: userId ? (mine[f.id] ?? []) : [],
			reacciones: reactionCounts[f.id] ?? {},
			my_reactions: userId ? (reactionMine[f.id] ?? []) : [],
			author_vive_en: homeVal[f.author_id] ?? null
		};
	}
	return out;
}


// ---- guardados (era services/guardados.ts) ----


// Guarda idempotente: si ya está devuelve false (el handler responde 200), si no true (201).
/**
 * Guarda una posta (idempotente: existente → false).
 * @param userId Usuario.
 * @param postId Posta.
 * @returns True si se creó, false si ya estaba.
 */
/** Símbolo exportado `markSaved`. */
export const markSaved = async (userId: string, postId: string): Promise<boolean> => {
	return interact(postId, userId, SAVED_TYPE);
}

// Quita idempotente: siempre 204 aunque no existiera.
/**
 * Quita el guardado (idempotente).
 * @param userId Usuario.
 * @param postId Posta.
 */
/** Símbolo exportado `unmarkSaved`. */
export const unmarkSaved = async (userId: string, postId: string): Promise<void> => {
	await uninteract(postId, userId, SAVED_TYPE);
}

// Lista propia paginada con forma de feed (orden guardado desc).

// Intención: un visitante cuenta una vez cada 24h; el autor nunca.
// Decide la clave (usuario o IP hasheada), purga la ventana vencida e
// inserta; si ya existe, no suma. Falla si: la base falla (se ignora afuera).
/**
 * Registra una vista (un visitante cuenta una vez cada 24h; el autor nunca; errores → false).
 * @param postId Posta.
 * @param authorId Autor.
 * @param userId Visitante o null (anónimo por IP hasheada).
 * @param ip IP para visitantes anónimos.
 * @returns True si sumó la vista.
 */
/** Símbolo exportado `recordView`. */
export const recordView = async (
	postId: string,
	authorId: string,
	userId: string | null,
	ip: string
): Promise<boolean> => {
	if (userId && userId === authorId) return false;
	const visitante =
		userId
			? `u:${userId}`
			: `ip:${createHmac('sha256', env.TOKEN_SECRET).update(ip).digest('hex')}`;
	try {
		await orm()
			.delete(postViews)
			.where(
				and(eq(postViews.postId, postId), lt(postViews.createdAt, sql`now() - interval '24 hours'`))
			);
		const ins = await orm()
			.insert(postViews)
			.values({ postId, visitor: visitante } as never)
			.onConflictDoNothing()
			.returning({ id: postViews.id });
		if (!ins[0]) return false;
		await orm()
			.update(posts)
			.set({ views: sql`${posts.views} + 1` })
			.where(eq(posts.id, postId));
		return true;
	} catch {
		return false;
	}
}

