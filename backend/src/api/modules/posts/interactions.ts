// TYPE: Functional
// ROLE: Interactions and saves.
// RESPONSIBILITY: Adhesiones, reactions, seen, saves and views (idempotent).
// Split from api/modules/posts (ex common.ts).


import { log } from '../../../api/telemetry.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, like, lt, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { createHmac } from 'node:crypto';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { PhotoUrlSchema, CURRENCIES, POST_LIMITS, MESSAGE_LIMITS, fieldError, REPORT_STATUS, REPORT_REASON, REPORT_OBJECT, REPORT_LIMITS, RESPONSE_TYPES, isResponseType, isCategoryVerb, isPropertyVerb, isPropiedad, isResponseAmount, type ResponseType, type ReportStatus, type ReportReason, type ReportObject } from '../../../contracts/index.ts';
import { categories, groups, messageReactions, templates, postInteractions, postItems, postMessages, postViews, posts, reports, roles, userAttributes, users, type InteractionType } from '../../../schema.ts';
import { validateBody, editWithDeadline, deleteOwn } from '../../../api/modules/social/index.ts';
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

// ---- interacciones (era services/interacciones.ts) ----



// Propósito: un solo vocabulario para guardar/adherir/reaccionar; el tipo
// distingue la intención y el único (posta, usuario, tipo) la idempotencia.
// Si falla, la fila no existe y el conteo no la incluye.
/**
 * Tipo de interacción para guardados.
 */
export const SAVED_TYPE = 'guardado' as const;

/**
 * Tipo de interacción para una adhesión.
 * @param type Tipo de respuesta.
 * @returns El tipo de interacción.
 */
/** Símbolo exportado `respondType`. */
export const respondType = (type: ResponseType): InteractionType => {
	return `adhesion:${ type}`;
}

// monto solo tiene sentido con ofrecer: en otro tipo se ignora (queda NULL).
const amountFor = (type: InteractionType, monto: unknown): string | null => {
	if (type !== 'adhesion:ofrecer' || monto === undefined || monto === null) return null;
	const s = String(monto).trim();
	if (!s) return null;
	if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
	if (Number(s) <= 0) return null;
	return s;
}

// Interactúa idempotente: si ya está devuelve false, si no true.
// No tira ante reintentos: el único (posta, usuario, tipo) lo garantiza.
/**
 * Crea una interacción idempotente (si ya está devuelve false).
 * @param postId Posta.
 * @param userId Usuario.
 * @param type Tipo de interacción.
 * @param monto Monto opcional (solo vale con ofrecer).
 * @returns True si se creó, false si ya existía.
 */
/** Símbolo exportado `interact`. */
export const interact = async (
	postId: string,
	userId: string,
	type: InteractionType,
	monto?: unknown
): Promise<boolean> => {
	const existe = await orm()
		.select({ id: postInteractions.id })
		.from(postInteractions)
		.where(
			and(
				eq(postInteractions.postId, postId),
				eq(postInteractions.userId, userId),
				eq(postInteractions.type, type)
			)
		)
		.limit(1);
	if (existe[0]) return false;
	await orm()
		.insert(postInteractions)
		.values({ postId, userId, type, amount: amountFor(type, monto) } as never)
		.onConflictDoNothing();
	try {
		const { touchPost } = await import('./juicio.ts');
		await touchPost(postId);
	} catch { /* el juicio no rompe la interacción */ }
	return true;
}

// Desinteractúa idempotente: siempre resuelve aunque no existiera.
/**
 * Borra una interacción (idempotente, no falla si no existía).
 * @param postId Posta.
 * @param userId Usuario.
 * @param type Tipo de interacción.
 */
/** Símbolo exportado `uninteract`. */
export const uninteract = async (
	postId: string,
	userId: string,
	type: InteractionType
): Promise<void> => {
	try {
		const { touchPost } = await import('./juicio.ts');
		await touchPost(postId);
	} catch { /* el juicio no rompe la interacción */ }
	await orm()
		.delete(postInteractions)
		.where(
			and(
				eq(postInteractions.postId, postId),
				eq(postInteractions.userId, userId),
				eq(postInteractions.type, type)
			)
		);
}

// Conteos por lote: {postaId: { tipo: count}} (un solo GROUP BY, sin N+1).
/**
 * Conteos de interacciones por lote en una sola query.
 * @param ids Ids de postas.
 * @returns Mapa postaId → tipo → conteo.
 */
/** Símbolo exportado `countsOf`. */
export const countsOf = async (ids: string[]): Promise<Record<string, Record<string, number>>> => {
	const out: Record<string, Record<string, number>> = {};
	for (const id of ids) out[id] = {};
	if (!ids.length) return out;
	const rows = await orm()
		.select({
			postId: postInteractions.postId,
			type: postInteractions.type,
			total: sql<string>`COUNT(*)`.as('total')
		})
		.from(postInteractions)
		.where(inArray(postInteractions.postId, ids))
		.groupBy(postInteractions.postId, postInteractions.type);
	for (const f of rows) out[f.postId]![f.type] = Number(f.total);
	return out;
}

// Tipos propios por lote: {postaId: [tipos]} (una sola query, sin N+1).
/**
 * Tipos de interacción propios por lote en una sola query.
 * @param userId Usuario.
 * @param ids Ids de postas.
 * @returns Mapa postaId → tipos propios.
 */
/** Símbolo exportado `mineOf`. */
export const mineOf = async (
	userId: string,
	ids: string[]
): Promise<Record<string, string[]>> => {
	const out: Record<string, string[]> = {};
	for (const id of ids) out[id] = [];
	if (!ids.length) return out;
	const rows = await orm()
		.select({ postId: postInteractions.postId, type: postInteractions.type })
		.from(postInteractions)
		.where(and(eq(postInteractions.userId, userId), inArray(postInteractions.postId, ids)));
	for (const f of rows) out[f.postId]!.push(f.type);
	return out;
}

// Postas guardadas por lote: {postaId: true} (una sola query, sin N+1).
/**
 * Postas guardadas del usuario por lote en una sola query.
 * @param userId Usuario.
 * @param ids Ids de postas.
 * @returns Conjunto de ids guardados.
 */
/** Símbolo exportado `savedSetOf`. */
export const savedSetOf = async (
	userId: string,
	ids: string[]
): Promise<Set<string>> => {
	if (!userId || !ids.length) return new Set();
	const rows = await orm()
		.select({ postId: postInteractions.postId })
		.from(postInteractions)
		.where(
			and(
				eq(postInteractions.userId, userId),
				eq(postInteractions.type, SAVED_TYPE),
				inArray(postInteractions.postId, ids)
			)
		);
	return new Set(rows.map((f) => f.postId));
}

// ---- adhesiones (era services/adhesiones.ts; conteos/mías pelados llevan sufijo para no chocar con interacciones) ----


// Fuente única: la tabla categoría→verbos vive en backend/src/contracts y se re-exporta.


// Adhiere idempotente: si ya está devuelve false (200), si no true (201).
/**
 * Adhiere a una posta (idempotente: existente → false).
 * @param userId Usuario.
 * @param postId Posta.
 * @param type Tipo de respuesta.
 * @param monto Monto opcional.
 * @returns True si se creó, false si ya existía.
 */
/** Símbolo exportado `respond`. */
export const respond = async (
	userId: string,
	postId: string,
	type: ResponseType,
	monto?: unknown
): Promise<boolean> => {
	return interact(postId, userId, respondType(type), monto);
}

// Quita idempotente: siempre 204 aunque no existiera.
/**
 * Quita la adhesión (idempotente).
 * @param userId Usuario.
 * @param postId Posta.
 * @param type Tipo de respuesta.
 */
/** Símbolo exportado `unrespond`. */
export const unrespond = async (
	userId: string,
	postId: string,
	type: string
): Promise<void> => {
	await uninteract(postId, userId, respondType(type as ResponseType));
}

// Conteos por lote: {postaId: { tipo: count}} con tipos pelados (sin prefijo),
// solo adhesiones (un solo GROUP BY, sin N+1).
/**
 * Conteos de adhesiones por lote con tipos pelados (sin prefijo).
 * @param ids Ids de postas.
 * @returns Mapa postaId → tipo → conteo.
 */
/** Símbolo exportado `respondCounts`. */
export const respondCounts = async (ids: string[]): Promise<Record<string, Record<string, number>>> => {
	const rawCounts = await countsOf(ids);
	const out: Record<string, Record<string, number>> = {};
	for (const id of ids) out[id] = {};
	for (const [id, mapa] of Object.entries(rawCounts)) {
		for (const [type, total] of Object.entries(mapa)) {
			if (type.startsWith('adhesion:')) out[id]![type.slice('adhesion:'.length)] = total;
		}
	}
	return out;
}

// Tipos propios por lote: {postaId: [tipos]} pelados (una sola query, sin N+1).
/**
 * Adhesiones propias por lote con tipos pelados.
 * @param userId Usuario.
 * @param ids Ids de postas.
 * @returns Mapa postaId → tipos propios.
 */
/** Símbolo exportado `mineResponds`. */
export const mineResponds = async (
	userId: string,
	ids: string[]
): Promise<Record<string, string[]>> => {
	const rawCounts = await mineOf(userId, ids);
	const out: Record<string, string[]> = {};
	for (const id of ids) out[id] = [];
	for (const [id, tipos] of Object.entries(rawCounts)) {
		out[id] = tipos
			.filter((t) => t.startsWith('adhesion:'))
			.map((t) => t.slice('adhesion:'.length));
	}
	return out;
}

// ---- reacciones con emoji (POST-15) ----

// Decisión documentada: única por (posta, usuario, emoji) —un usuario puede
// poner varios emojis distintos, cada uno idempotente—. Reusa
// posta_interacciones con tipo `reaccion:<emoji>` (sin migración: la tabla ya
// lo contempla desde FUND-08). La lista cerrada vive en contracts/reacciones.

/** Reacciona idempotente: true si se creó (201), false si ya estaba (200). */
export const react = async (
	userId: string,
	postId: string,
	emoji: string
): Promise<boolean> => {
	return interact(postId, userId, `reaccion:${emoji}`);
}

/** Quita la reacción (idempotente). */
export const unreact = async (
	userId: string,
	postId: string,
	emoji: string
): Promise<void> => {
	await uninteract(postId, userId, `reaccion:${emoji}`);
}

/** Conteos de reacciones por lote, públicos. */
export const reactCounts = async (ids: string[]): Promise<Record<string, Record<string, number>>> => {
	const rawCounts = await countsOf(ids);
	const out: Record<string, Record<string, number>> = {};
	for (const id of ids) out[id] = {};
	for (const [id, mapa] of Object.entries(rawCounts)) {
		for (const [type, total] of Object.entries(mapa)) {
			if (type.startsWith('reaccion:')) out[id]![type.slice('reaccion:'.length)] = total;
		}
	}
	return out;
}

/** Reacciones propias por lote. */
export const mineReacts = async (
	userId: string,
	ids: string[]
): Promise<Record<string, string[]>> => {
	const rawCounts = await mineOf(userId, ids);
	const out: Record<string, string[]> = {};
	for (const id of ids) out[id] = [];
	for (const [id, tipos] of Object.entries(rawCounts)) {
		out[id] = tipos
			.filter((t) => t.startsWith('reaccion:'))
			.map((t) => t.slice('reaccion:'.length));
	}
	return out;
}

/** Detalle de una reacción: quién y cuándo (ISO). */
export type ReactorDetail = { username: string; created_at: string };

/** Quién reaccionó por emoji con fecha (solo autor o admin; el resto recibe 403). */
export const reactorsOf = async (postId: string): Promise<Record<string, ReactorDetail[]>> => {
	const out: Record<string, ReactorDetail[]> = {};
	const rows = await orm()
		.select({ type: postInteractions.type, username: users.username, createdAt: postInteractions.createdAt })
		.from(postInteractions)
		.innerJoin(users, eq(users.id, postInteractions.userId))
		.where(
			and(
				eq(postInteractions.postId, postId),
				like(postInteractions.type, 'reaccion:%')
			)
		);
	for (const f of rows) {
		const emoji = f.type.slice('reaccion:'.length);
		(out[emoji] ??= []).push({ username: f.username, created_at: f.createdAt instanceof Date ? f.createdAt.toISOString() : String(f.createdAt) });
	}
	for (const k of Object.keys(out)) out[k]!.sort((x, y) => (x.created_at < y.created_at ? -1 : 1));
	return out;
}

/** true si el usuario tiene el rol dado (p. ej. 'admin'). */
export const hasRole = async (userId: string, role: string): Promise<boolean> => {
	const rows = await orm()
		.select({ name: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, userId));
	return rows.some((r) => r.name === role);
}

/** Mensaje visible (no borrado) por id. */
export const messageVisible = async (id: string) => {
	const rows = await orm()
		.select({ id: postMessages.id, contextType: postMessages.contextType, contextId: postMessages.contextId, authorId: postMessages.authorId })
		.from(postMessages)
		.where(and(eq(postMessages.id, id), eq(postMessages.deleted, false)));
	return rows[0] ?? null;
};

/** Agrega reacción a un mensaje (idempotente: true si se creó). */
export const reactMessage = async (userId: string, messageId: string, emoji: string): Promise<boolean> => {
	try {
		const { touchMessagePost } = await import('./juicio.ts');
		await touchMessagePost(messageId);
	} catch { /* el juicio no rompe la reacción */ }
	try {
		await orm().insert(messageReactions).values({ messageId: messageId, userId, emoji });
		return true;
	} catch {
		return false;
	}
};

/** Quita reacción a un mensaje (idempotente). */
export const unreactMessage = async (userId: string, messageId: string, emoji: string): Promise<void> => {
	try {
		const { touchMessagePost } = await import('./juicio.ts');
		await touchMessagePost(messageId);
	} catch { /* el juicio no rompe la reacción */ }
	await orm()
		.delete(messageReactions)
		.where(
			and(
				eq(messageReactions.messageId, messageId),
				eq(messageReactions.userId, userId),
				eq(messageReactions.emoji, emoji)
			)
		);
};

/** Conteos de reacciones de un mensaje. */
export const countsMessage = async (messageId: string): Promise<Record<string, number>> => {
	const rows = await orm()
		.select({ emoji: messageReactions.emoji, total: sql<string>`COUNT(*)`.as('total') })
		.from(messageReactions)
		.where(eq(messageReactions.messageId, messageId))
		.groupBy(messageReactions.emoji);
	const out: Record<string, number> = {};
	for (const r of rows) out[r.emoji] = Number(r.total);
	return out;
};

/** Emojis propios en un mensaje. */
export const mineMessage = async (userId: string, messageId: string): Promise<string[]> => {
	const rows = await orm()
		.select({ emoji: messageReactions.emoji })
		.from(messageReactions)
		.where(and(eq(messageReactions.messageId, messageId), eq(messageReactions.userId, userId)));
	return rows.map((r) => r.emoji);
};

// ---- visto realista solo para el autor (POST-16) ----

// Decisión documentada: el +1 anónimo de posta_vistas (POST-02) sigue como
// conteo público; el QUIÉN vive acá como interacción fija `visto`, única por
// (posta, usuario) e idempotente vía interact(). Sin migración: la tabla ya
// contempla tipos libres desde FUND-08. El autor nunca se registra a sí mismo.

/**
 * Tipo de interacción para el visto del autor (POST-16).
 */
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
