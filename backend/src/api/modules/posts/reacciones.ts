// TYPE: Functional
// ROLE: Reacciones y adhesiones: emojis en postas y mensajes.
// RESPONSIBILITY: Reaccionar y quitar en postas y mensajes, agregados y fábrica.
// DEFINES: ver marcadores por bloque.
import { ResponseType } from '../../../contracts/index.ts';
import { isReactionEmoji } from '../../../contracts/reacciones.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { postMessages } from '../../../schema/posts.ts';
import { messageReactions, postInteractions, type InteractionType } from '../../../schema/social.ts';
import { assertCanSeeWho } from '../../authz.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, optionalUser, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { blockedBetween } from '../social/bloqueos.ts';
import { activePostById, postDetailById } from './lectura.ts';
import { touchMessagePost, touchPost } from './juicio.ts';
import { and, eq, inArray, like, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';


// ── make-unreact.ts:  Fábrica de endpoints DELETE reaccion/:emoji (posta y mensaje). ──
type UnreactSpec = {
	path: string;
	summary: string;
	remove: (userId: string, id: string, emoji: string) => Promise<unknown>;
};

/** Arma contrato + app de quitar reacción (spec: ruta, resumen, servicio). */
export const makeUnreact = (spec: UnreactSpec): { Contract: Contract; app: ReturnType<typeof defineEndpoint> } => {
	const Contract: Contract = {
		path: spec.path,
		method: 'DELETE',
		summary: spec.summary,
		tags: ['posts'],
		guards: [enforceOrigin, requireSession],
		I: [
			{
				from: 'params',
				schema: v.object({ id: v.pipe(v.string(), v.uuid()), emoji: v.pipe(v.string(), v.minLength(1)) })
			}
		],
		outcomes: { 204: 'Quitada' },
		examples: [{ title: 'remove reaction', answers: null }]
	};
	const app = defineEndpoint(Contract, async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		await spec.remove(ctx.user.userId, String(ctx.params['id']), String(ctx.params['emoji']));
		return { status: 204 };
	});
	return { Contract, app };
};

// ── post-react.ts:  Reacciones y adhesiones a postas. ──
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
	await touchPost(postId);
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
	await touchPost(postId);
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


// Fuente única: la tabla canal→verbos vive en backend/src/contracts y se re-exporta.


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

// ── react-post.ts:  Endpoint POST /posts/:id/reaccion (reacts with a closed-list emoji). ──
/** Contrato: escritura con sesión, emoji de lista cerrada (resto 400), idempotente 201/200. */
export const ReactPostContract = {
	path: '/postas/:id/reaccion',
	method: 'POST',
	summary: 'React to a posta with an emoji.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ emoji: v.string() }) }
	],
	O: v.looseObject({ reacted: v.boolean(), emoji: v.string() }),
	outcomes: {
		200: 'Ya reaccionada',
		201: 'Reaccionada',
	},
	examples: [
		{
			title: 'react with heart',
			sends: { emoji: '❤️' },
			answers: { reacted: true, emoji: '❤️' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts/:id/reaccion.
 * Mount it with `app.route('/', reactPost)`.
 */
export const reactPost = defineEndpoint(ReactPostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const emoji = String(ctx.body['emoji']);
	if (!isReactionEmoji(emoji))
		throw new HTTPException(400, { message: 'Datos inválidos: emoji: tiene que ser un único emoji' });
	const me = ctx.user.userId;
	const activePost = await activePostById(String(ctx.params['id']));
	if (!activePost) throw new HTTPException(404, { message: 'No encontrado' });
	if (activePost.author_id !== me && (await blockedBetween(me, activePost.author_id)))
		throw new HTTPException(404, { message: 'No encontrado' });
	const id = String(ctx.params['id']);
	const created = await react(me, id, emoji);
	return { status: created ? 201 : 200, body: { reacted: true, emoji } };
});

// ── unreact-post.ts:  Endpoint DELETE /posts/:id/reaccion/:emoji (removes a reaction). ──
const { Contract: UnreactPostContract, app: unreactPost } = makeUnreact({
	path: '/postas/:id/reaccion/:emoji',
	summary: 'Remove an emoji reaction.',
	remove: unreact
});

export { UnreactPostContract, unreactPost };

// ── message-react.ts:  Reacciones y visibilidad de mensajes. ──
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

// ── react-message.ts:  Endpoint POST /mensajes/:id/reaccion (adds an emoji reaction to a comment). ──
/** Contrato: alta de reacción a comentario con sesión; emoji único cualquiera. */
export const ReactMessageContract = {
	path: '/mensajes/:id/reaccion',
	method: 'POST',
	summary: 'Add an emoji reaction to a comment.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ emoji: v.pipe(v.string(), v.minLength(1)) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'Ya estaba', 201: 'Creada' },
	examples: [
		{
			title: 'react to comment',
			sends: { emoji: '❤️' },
			answers: { reacted: true, emoji: '❤️' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /mensajes/:id/reaccion.
 * Mount it with `app.route('/', reactMessageEndpoint)`.
 */
export const reactMessageEndpoint = defineEndpoint(ReactMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const emoji = String(ctx.body['emoji']);
	if (!isReactionEmoji(emoji))
		throw new HTTPException(400, { message: 'Datos inválidos: emoji: tiene que ser un único emoji' });
	const m = await messageVisible(String(ctx.params['id']));
	if (!m) throw new HTTPException(404, { message: 'No encontrado' });
	const created = await reactMessage(ctx.user.userId, m.id, emoji);
	return { status: created ? 201 : 200, body: { reacted: true, emoji } };
});

// ── unreact-message.ts:  Endpoint DELETE /mensajes/:id/reaccion/:emoji (removes a comment reaction). ──
const { Contract: UnreactMessageContract, app: unreactMessageEndpoint } = makeUnreact({
	path: '/mensajes/:id/reaccion/:emoji',
	summary: 'Remove an emoji reaction from a comment.',
	remove: unreactMessage
});

export { UnreactMessageContract, unreactMessageEndpoint };

// ── list-reactions.ts:  Endpoint GET /posts/:id/reacciones (aggregate counts, author-only who). ──
/** Contrato: conteos públicos, `my_reactions` con sesión, `reactors` solo isAuthor o admin (resto 403). */
export const ListReactionsContract = {
	path: '/postas/:id/reacciones',
	method: 'GET',
	summary: 'Aggregate emoji counts; who-reacted only for the author.',
	tags: ['posts'],
	guards: [],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: v.object({ detalle: v.optional(v.string()) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'aggregate counts',
			answers: { counts: { '❤️': 2 }, my_reactions: [] },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts/:id/reacciones.
 * Mount it with `app.route('/', listReactions)`.
 */
export const listReactions = defineEndpoint(ListReactionsContract, async (ctx, c) => {
	const id = String(ctx.params['id']);
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const me = await optionalUser(c);
	const vid = me?.userId ?? null;
	const [counts, myReacts] = await Promise.all([
		reactCounts([id]),
		vid ? mineReacts(vid, [id]) : Promise.resolve({} as Record<string, string[]>)
	]);
	const body: Record<string, unknown> = {
		counts: counts[id] ?? {},
		my_reactions: vid ? (myReacts[id] ?? []) : []
	};
	// Propósito: quién reaccionó lo ven SOLO el autor o un admin; el resto pide
	// detalle y recibe 403 (la privacidad se decide acá, no en el cliente).
	if (ctx.query['detalle'] === 'reactors') {
		await assertCanSeeWho(vid, vid === r.author_id);
		body['reactors'] = await reactorsOf(id);
	}
	return body;
});

// ── list-message-reactions.ts:  Endpoint GET /mensajes/:id/reacciones (aggregate counts, privileged who). ──
/** Contrato: conteos públicos, `my_reactions` con sesión, `reactors` solo isAuthor del post o admin (resto 403). */
export const ListMessageReactionsContract = {
	path: '/mensajes/:id/reacciones',
	method: 'GET',
	summary: 'Aggregate emoji counts for a comment; who-reacted only for the post author or admin.',
	tags: ['posts'],
	guards: [],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: v.object({ detalle: v.optional(v.string()) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'aggregate counts',
			answers: { counts: { '❤️': 2 }, my_reactions: [] },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /mensajes/:id/reacciones.
 * Mount it with `app.route('/', listMessageReactions)`.
 */
export const listMessageReactions = defineEndpoint(ListMessageReactionsContract, async (ctx, c) => {
	const id = String(ctx.params['id']);
	const m = await messageVisible(id);
	if (!m) throw new HTTPException(404, { message: 'No encontrado' });
	const me = await optionalUser(c);
	const vid = me?.userId ?? null;
	const [counts, myReacts] = await Promise.all([
		countsMessage(id),
		vid ? mineMessage(vid, id) : Promise.resolve([] as string[])
	]);
	const body: Record<string, unknown> = { counts, my_reactions: vid ? myReacts : [] };
	// Propósito: quién reaccionó lo ven SOLO el autor del post o un admin;
	// el resto pide detalle y recibe 403 (la privacidad se decide acá, no en el cliente).
	if (ctx.query['detalle'] === 'reactors') {
		let isAuthor = false;
		if (vid && m.contextType === 'posta') {
			const r = await postDetailById(m.contextId);
			isAuthor = !!r && r.author_id === vid;
		}
		await assertCanSeeWho(vid, isAuthor);
		const rows = await orm()
			.select({ emoji: messageReactions.emoji, username: users.username, createdAt: messageReactions.createdAt })
			.from(messageReactions)
			.innerJoin(users, eq(users.id, messageReactions.userId))
			.where(eq(messageReactions.messageId, id));
		body['reactors'] = groupReactors(rows);
	}
	return body;
});
