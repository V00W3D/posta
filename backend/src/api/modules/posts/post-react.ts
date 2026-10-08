// TYPE: Functional
// ROLE: Reacciones y adhesiones a postas.
// RESPONSIBILITY: Interactuar, contar, mías, guardados-set y reactores.
// MAIN OPERATION: interact, countsOf, react, reactorsOf.

import { and, eq, inArray, like, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import type { ResponseType } from '../../../contracts/index.ts';
import { postInteractions, type InteractionType } from '../../../schema/social.ts';
import { users } from '../../../schema/auth.ts';
import { touchPost } from './post-judge.ts';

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

/** Agrupa filas {emoji, username, createdAt} por emoji con fecha ISO, ordenadas (C2). */
export const groupReactors = (rows: { emoji: string; username: string; createdAt: Date | string }[]): Record<string, ReactorDetail[]> => {
	const out: Record<string, ReactorDetail[]> = {};
	for (const f of rows) {
		(out[f.emoji] ??= []).push({ username: f.username, created_at: f.createdAt instanceof Date ? f.createdAt.toISOString() : String(f.createdAt) });
	}
	for (const k of Object.keys(out)) out[k]!.sort((x, y) => (x.created_at < y.created_at ? -1 : 1));
	return out;
};

/** Quién reaccionó por emoji con fecha (solo autor o admin; el resto recibe 403). */
export const reactorsOf = async (postId: string): Promise<Record<string, ReactorDetail[]>> => {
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
	return groupReactors(rows.map((f) => ({ emoji: f.type.slice('reaccion:'.length), username: f.username, createdAt: f.createdAt })));
}

/** true si el usuario tiene el rol dado (p. ej. 'admin'). */
