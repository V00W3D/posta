// TYPE: Functional
// ROLE: Vistos y guardados: permanencia con respaldo y favoritos propios.
// RESPONSIBILITY: Registro de vistos, lista de espectadores, guardar y favoritos.
// DEFINES: ver marcadores por bloque.
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { userAttributes, users } from '../../../schema/auth.ts';
import { postViews, posts } from '../../../schema/posts.ts';
import { postInteractions } from '../../../schema/social.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { blockedBetween } from '../social/blocks.ts';
import { activePostById } from './feed-rows.ts';
import { myAttendances } from './asistencia.ts';
import { SAVED_TYPE, interact, mineReacts, mineResponds, reactCounts, respondCounts, uninteract } from './reactions.ts';
import { and, eq, inArray, lt, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { createHmac } from 'node:crypto';
import * as v from 'valibot';

// ── post-seen.ts:  Vistos, hogar y guardados de postas. ──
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
	const [counts, mine, homeVal, reactionCounts, reactionMine, asistenciasMias] = await Promise.all([
		respondCounts(ids),
		userId ? mineResponds(userId, ids) : Promise.resolve({} as Record<string, string[]>),
		homeOf([...new Set(rows.map((f) => f.author_id))]),
		reactCounts(ids),
		userId ? mineReacts(userId, ids) : Promise.resolve({} as Record<string, string[]>),
		userId ? myAttendances(userId, ids) : Promise.resolve({} as Record<string, string>)
	]);
	const out: Record<string, Record<string, unknown>> = {};
	for (const f of rows) {
		out[f.id] = {
			adhesiones: counts[f.id] ?? {},
			mis_adhesiones: userId ? (mine[f.id] ?? []) : [],
			reacciones: reactionCounts[f.id] ?? {},
			my_reactions: userId ? (reactionMine[f.id] ?? []) : [],
			mi_asistencia: userId ? (asistenciasMias[f.id] ?? null) : null,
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

// ── record-seen.ts:  Endpoint POST /postas/:id/seen (records a dwell-backed view, POST-16). ──
/**
 * The contract: session write, idempotent (201/200), author never records
 * self, blocked authors hide as 404. Reuses posta_interacciones as `visto`.
 */
export const RecordSeenContract = {
	path: '/postas/:id/vistas',
	method: 'POST',
	summary: 'Record that I saw a posta (author sees who).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ seen: v.boolean() }),
	outcomes: {
		200: 'Ya vista',
		201: 'Vista',
	},
	examples: [
		{
			title: 'mark as seen',
			sends: {},
			answers: { seen: true },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /postas/:id/seen.
 * Mount it with `app.route('/', recordSeen)`.
 */
export const recordSeen = defineEndpoint(RecordSeenContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const activePost = await activePostById(String(ctx.params['id']));
	if (!activePost) throw new HTTPException(404, { message: 'No encontrado' });
	if (activePost.author_id === me) return { status: 200, body: { seen: false } };
	if (await blockedBetween(me, activePost.author_id))
		throw new HTTPException(404, { message: 'No encontrado' });
	const id = String(ctx.params['id']);
	const created = await markSeen(me, id);
	return { status: created ? 201 : 200, body: { seen: created } };
});

// ── list-seen.ts:  Endpoint GET /postas/:id/seen (author-only viewer list, POST-16). ──
/**
 * The contract: the viewer list is author-only (rest get 403), blocked
 * pairs hide as 404, missing posts are 404 without oracle.
 */
export const ListSeenContract = {
	path: '/postas/:id/vistas',
	method: 'GET',
	summary: 'List who saw a posta (author only).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ viewers: v.array(v.string()) }),
	examples: [
		{
			title: 'author lists viewers',
			answers: { viewers: ['lucia'] },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /postas/:id/seen.
 * Mount it with `app.route('/', listSeen)`.
 */
export const listSeen = defineEndpoint(ListSeenContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const activePost = await activePostById(String(ctx.params['id']));
	if (!activePost) throw new HTTPException(404, { message: 'No encontrado' });
	if (await blockedBetween(me, activePost.author_id))
		throw new HTTPException(404, { message: 'No encontrado' });
	// Propósito: quién vio lo ve SOLO el autor; el resto recibe 403 (la
	// privacidad se decide acá, no en el cliente).
	if (activePost.author_id !== me) throw new HTTPException(403, { message: 'Sin permiso' });
	return { viewers: await viewersOf(String(ctx.params['id'])) };
});
