// TYPE: Functional
// ROLE: Lógica compartida de posts (feed, alta, adhesiones, mensajes, reports).
// RESPONSIBILITY: Hogar único de lo que era modules/posts: consultas Drizzle y reglas sin HTTP.
// MAIN OPERATION: Ninguna propia; los endpoints de api/modules/posts y mundo/admin la usan.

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
export { RESPONSE_TYPES, isResponseType, isCategoryVerb, isPropertyVerb, isResponseAmount } from '../../../contracts/index.ts';
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

// ---- estilo (era services/estilo.ts) ----


// Normaliza el posta con defaults; fuera de lista es 400.
/**
 * Normaliza el estilo del posta con defaults (borde, intensidad, textura, fuente, tinta).
 * @param v Valor crudo a normalizar.
 * @returns Estilo normalizado.
 * @throws HTTPException 400 si algún campo está fuera de lista.
 */
/** Símbolo exportado `normalizeStyle`. */
export const normalizeStyle = (v: unknown): Record<string, unknown> => {
	const badField = (c: string): HTTPException =>
		new HTTPException(400, { message: 'Datos inválidos: ' + `estilo.${c} inválido` });
	const o = (v !== null && typeof v === 'object' ? v : {}) as Record<string, unknown>;
	const get = (k: string): string | undefined =>
		typeof o[k] === 'string' ? (o[k] as string) : undefined;
	const borde = get('borde') ?? 'recto';
	if (!['recto', 'spikes', 'waves', 'torn'].includes(borde))
		throw badField('borde: vale recto, spikes, waves o torn');
	const intensidad = typeof o['intensidad'] === 'number' ? (o['intensidad'] as number) : 1;
	if (![1, 2, 3].includes(intensidad)) throw badField('intensidad: vale 1, 2 o 3');
	const textura = get('textura') ?? 'papel';
	if (!['papel', 'kraft', 'cuadriculado'].includes(textura))
		throw badField('textura: vale papel, kraft o cuadriculado');
	const fuente = get('fuente') ?? 'texto';
	if (!['display', 'texto', 'mono'].includes(fuente))
		throw badField('fuente: vale display, texto o mono');
	const tinta = get('tinta') ?? 'auto';
	if (!['auto', 'marfil', 'arena', 'celeste', 'menta', 'rosa', 'lila'].includes(tinta)) {
		throw badField('tinta: vale auto, marfil, arena, celeste, menta, rosa o lila');
	}
	return { borde, intensidad, textura, fuente, tinta };
}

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
export type ReactorDetalle = { username: string; created_at: string };

/** Quién reaccionó por emoji con fecha (solo autor o admin; el resto recibe 403). */
export const reactorsOf = async (postId: string): Promise<Record<string, ReactorDetalle[]>> => {
	const out: Record<string, ReactorDetalle[]> = {};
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
export const tieneRol = async (userId: string, rol: string): Promise<boolean> => {
	const rows = await orm()
		.select({ name: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, userId));
	return rows.some((r) => r.name === rol);
}

/** Mensaje visible (no borrado) por id. */
export const mensajeVisible = async (id: string) => {
	const rows = await orm()
		.select({ id: postMessages.id, contextType: postMessages.contextType, contextId: postMessages.contextId, authorId: postMessages.authorId })
		.from(postMessages)
		.where(and(eq(postMessages.id, id), eq(postMessages.deleted, false)));
	return rows[0] ?? null;
};

/** Agrega reacción a un mensaje (idempotente: true si se creó). */
export const reactMensaje = async (userId: string, mensajeId: string, emoji: string): Promise<boolean> => {
	try {
		await orm().insert(messageReactions).values({ messageId: mensajeId, userId, emoji });
		return true;
	} catch {
		return false;
	}
};

/** Quita reacción a un mensaje (idempotente). */
export const unreactMensaje = async (userId: string, mensajeId: string, emoji: string): Promise<void> => {
	await orm()
		.delete(messageReactions)
		.where(
			and(
				eq(messageReactions.messageId, mensajeId),
				eq(messageReactions.userId, userId),
				eq(messageReactions.emoji, emoji)
			)
		);
};

/** Conteos de reacciones de un mensaje. */
export const countsMensaje = async (mensajeId: string): Promise<Record<string, number>> => {
	const rows = await orm()
		.select({ emoji: messageReactions.emoji, total: sql<string>`COUNT(*)`.as('total') })
		.from(messageReactions)
		.where(eq(messageReactions.messageId, mensajeId))
		.groupBy(messageReactions.emoji);
	const out: Record<string, number> = {};
	for (const r of rows) out[r.emoji] = Number(r.total);
	return out;
};

/** Emojis propios en un mensaje. */
export const mineMensaje = async (userId: string, mensajeId: string): Promise<string[]> => {
	const rows = await orm()
		.select({ emoji: messageReactions.emoji })
		.from(messageReactions)
		.where(and(eq(messageReactions.messageId, mensajeId), eq(messageReactions.userId, userId)));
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

// ---- store/feed (era services/store.ts) ----

/**
 * Columnas del select de postas del feed.
 */
/**
 * Fila de posta del feed (proyección pública con autor, grupo y categoría).
 */
export type PostRow = {
	id: string;
	author_id: string;
	author_username: string;
	author_tipo_cuenta: string;
	grupo_id: string | null;
	grupo_slug: string | null;
	grupo_name: string | null;
	categoria: string;
	titulo: string;
	cuerpo: string;
	tag: string | null;
	fotos: string[];
	regla_resolucion: string;
	resolved: boolean;
	resolved_by: string | null;
	estilo: string;
	vistas: number;
	created_at: string;
	updated_at: string;
	expires_at: string | null;
	precio: string | null;
	lugar: string | null;
	flex_price: boolean;
	disponible: boolean;
	visibilidad: string;
	autor_visibilidad: string;
	grupo_visibilidad: string | null;
	categoria_accent: string;
	categoria_icon: string;
	propiedades: string[];
}

// Columnas del feed: un solo select base Drizzle.
const feedColumns = () => {
	return {
		id: posts.id,
		author_id: posts.authorId,
		author_username: users.username,
		author_tipo_cuenta: users.accountType,
		grupo_id: posts.groupId,
		grupo_slug: groups.slug,
		grupo_name: groups.name,
		categoria: categories.slug,
		titulo: posts.title,
		cuerpo: posts.body,
		tag: posts.tag,
		fotos: posts.photos,
		regla_resolucion: posts.resolutionRule,
		resolved: posts.resolved,
		resolved_by: posts.resolvedBy,
		estilo: sql<string>`${posts.style}::TEXT`.as('estilo'),
		vistas: posts.views,
		created_at: posts.createdAt,
		updated_at: posts.updatedAt,
		expires_at: posts.expiresAt,
		precio: posts.price,
		lugar: posts.place,
		flex_price: posts.flexPrice,
		disponible: posts.available,
		visibilidad: posts.visibility,
		autor_visibilidad: users.visibility,
		grupo_visibilidad: groups.visibility,
		categoria_accent: categories.accentHex,
		categoria_icon: categories.icon,
		propiedades: posts.propiedades,
	};
}

const baseFeedQuery = () => {
	return orm()
		.select(feedColumns())
		.from(posts)
		.innerJoin(users, eq(users.id, posts.authorId))
		.innerJoin(categories, eq(categories.id, posts.categoryId))
		.leftJoin(groups, eq(groups.id, posts.groupId));
}

/** Base del feed para reusar en joins extra (guardados). */
export const baseFeedRows = () => {
	return baseFeedQuery();
}

/** Normalizar fila para reusar fuera del store. */
export const normalizeRowExport = (r: Record<string, unknown>): PostRow => {
	return normalizeRow(r);
}

/** Filtro de vigencia del feed activo (no borrada, no resuelta, no vencida, autor activo).
 * AUTH-12: las posts de cuentas dadas de baja no se muestran (el perfil ya da 404).
 * GRUP-03: las posts de groups dados de baja no se muestran (baseFeedQuery hace leftJoin de groups).
 * MOD-02: tampoco las de cuentas suspendidas con plazo vigente (la caja sigue, sin contenido). */
export const vigente = () => {
	return and(
		eq(posts.deleted, false),
		eq(posts.resolved, false),
		eq(users.deleted, false),
		sql`("postas"."grupo_id" IS NULL OR "grupos"."deleted" = false)`,
		sql`("users"."suspendido_hasta" IS NULL OR "users"."suspendido_hasta" <= now())`,
		or(isNull(posts.expiresAt), gt(posts.expiresAt, sql`now()`))
	);
}

const normalizeRow = (r: Record<string, unknown>): PostRow => {
	const o = r as Record<string, unknown> & {
		created_at: unknown;
		expires_at: unknown;
		estilo: unknown;
		vistas: unknown;
	};
	return {
		...(r as unknown as PostRow),
		vistas: typeof o['vistas'] === 'number' ? (o['vistas'] as number) : Number(o['vistas'] ?? 0),
		estilo: typeof o['estilo'] === 'string' ? (o['estilo'] as string) : JSON.stringify(o['estilo'] ?? {}),
		created_at:
			o['created_at'] instanceof Date ? o['created_at'].toISOString() : String(o['created_at']),
		updated_at:
			o['updated_at'] instanceof Date
				? (o['updated_at'] as Date).toISOString()
				: String(o['updated_at'] ?? o['created_at']),
		expires_at:
			o['expires_at'] == null
				? null
				: o['expires_at'] instanceof Date
					? o['expires_at'].toISOString()
					: String(o['expires_at'])
	};
}

/** Una posta activa por id. */
export const activePostById = async (id: string): Promise<PostRow | null> => {
	const rows = await baseFeedQuery().where(and(vigente(), eq(posts.id, id))).limit(1);
	return rows[0] ? normalizeRow(rows[0] as Record<string, unknown>) : null;
}

/** Detalle sin filtro de resuelta (vigente aunque resuelta; autor activo: AUTH-12; grupo vigente: GRUP-03). */
export const postDetailById = async (id: string): Promise<PostRow | null> => {
	const rows = await baseFeedQuery()
		.where(
			and(
				eq(posts.id, id),
				eq(posts.deleted, false),
				eq(users.deleted, false),
				sql`("postas"."grupo_id" IS NULL OR "grupos"."deleted" = false)`,
				sql`("users"."suspendido_hasta" IS NULL OR "users"."suspendido_hasta" <= now())`,
				or(isNull(posts.expiresAt), gt(posts.expiresAt, sql`now()`))
			)
		)
		.limit(1);
	return rows[0] ? normalizeRow(rows[0] as Record<string, unknown>) : null;
}

// POSTA_DETALLE crudo eliminado: el detalle usa postDetailById (Drizzle, misma semántica).

/**
 * Serializa una fila de posta al JSON del feed (con items y estilo parseado).
 * @param r Fila normalizada.
 * @param items Items de la posta.
 * @returns Objeto JSON de respuesta.
 */
/** Símbolo exportado `postJson`. */
export const postJson = (r: PostRow, items: unknown[] = []): Record<string, unknown> => {
	let estilo: unknown = {};
	try {
		estilo = JSON.parse(r.estilo);
	} catch {
		estilo = {};
	}
	return {
		id: r.id,
		author_id: r.author_id,
		author_username: r.author_username,
		tipo_cuenta: (r as PostRow).author_tipo_cuenta ?? 'persona',
		grupo_id: r.grupo_id ?? null,
		grupo_slug: r.grupo_slug ?? null,
		grupo_name: r.grupo_name ?? null,
		categoria: r.categoria,
		titulo: r.titulo,
		cuerpo: r.cuerpo,
		tag: r.tag,
		fotos: r.fotos ?? [],
		regla_resolucion: r.regla_resolucion,
		resolved: r.resolved,
		resolved_by: (r as PostRow).resolved_by ?? null,
		estilo,
		vistas: r.vistas,
		created_at: r.created_at,
		updated_at: r.updated_at,
		editada: r.updated_at > r.created_at,
		expires_at: r.expires_at,
		precio: (r as PostRow).precio ?? null,
		lugar: (r as PostRow).lugar ?? null,
		flex_price: (r as PostRow).flex_price ?? false,
		disponible: (r as PostRow).disponible ?? true,
		categoria_accent: (r as PostRow).categoria_accent ?? '',
		categoria_icon: (r as PostRow).categoria_icon ?? '',
		propiedades: (r as PostRow).propiedades ?? [],
		items
	};
}

const ITEM_KINDS = ['date', 'url', 'image', 'attribute'];

// Falla 400 con el campo puntual (items[i].data.campo) para que el
// formulario marque el renglón exacto. Usa el esquema compartido
// (FUND-02): FotoUrl de backend/src/contracts, no rangos a mano.
const campo = (i: number, sub: string, motivo: string): never => {
	throw new HTTPException(400, {
		message: 'Datos inválidos: ' + `items[${i}].data.${sub}: ${ motivo}`,
		cause: { field: `items[${i}].data.${sub}` }
	});
}

const isValidHttpUrl = (url: string): boolean => {
	const r = v.safeParse(PhotoUrlSchema, url);
	return r.success;
}

/**
 * Valida los items contra el esquema de la plantilla (kinds, precio/moneda, requeridos).
 * @param items Renglones a validar.
 * @param esquema Esquema de la plantilla.
 * @param categoria Categoría (venta_oferta exige precio y moneda).
 * @throws HTTPException 400 si algo no cumple.
 */
/** Símbolo exportado `validateItems`. */
export const validateItems = (
	items: Array<{ kind: string; data: unknown }>,
	esquema: Array<{ kind: string; key: string; required: boolean }>,
	categoria?: string
): void => {
	for (let i = 0; i < items.length; i++) {
		const it = items[i]!;
		if (!ITEM_KINDS.includes(it.kind))
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `items[${i}].kind: kind desconocido: ${it.kind}`,
				cause: { field: `items[${i}].kind` }
			});
		const d = (it.data !== null && typeof it.data === 'object' ? it.data : {}) as Record<
			string,
			unknown
		>;
		if (it.kind === 'attribute') {
			if (typeof d['key'] !== 'string' || !(d['key'] as string).trim())
				campo(i, 'key', 'clave requerida');
			if (d['value'] === undefined || d['value'] === null || String(d['value']).trim() === '')
				campo(i, 'valor', 'valor requerido');
			const key = (d['key'] as string).trim();
			const val = String(d['value']).trim();
			if (key === 'precio') {
				const normalizado = val.replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
				if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) campo(i, 'value', 'el precio es decimal positivo de hasta 2 decimales');
				else {
					const n = Number(normalizado);
					if (!Number.isFinite(n) || n <= 0) campo(i, 'value', 'el precio debe ser un número mayor a 0');
				}
			}
			if (key === 'moneda') {
				if (!(CURRENCIES as readonly string[]).includes(val))
					campo(i, 'value', `la moneda vale ${(CURRENCIES as readonly string[]).join(', ')}`);
			}
		} else if (it.kind === 'date') {
			if (typeof d['start'] !== 'string' || !d['start'].trim())
				campo(i, 'start', 'fecha de inicio requerida');
			if (Number.isNaN(Date.parse(d['start'] as string)))
				campo(i, 'start', 'fecha inválida');
		} else {
			if (typeof d['url'] !== 'string' || !d['url'].trim())
				campo(i, 'url', 'url requerida');
			if (!isValidHttpUrl((d['url'] as string).trim()))
				campo(i, 'url', 'debe ser una URL http/https');
		}
	}
	for (const req of esquema.filter((r) => r.required)) {
		const tiene =
			req.key === 'moneda' || req.key === 'precio'
				? items.some(
						(it) =>
							it.kind === 'attribute' &&
							((it.data as Record<string, unknown> | null)?.['key'] as string)?.trim?.() ===
								req.key
					)
				: items.some((it) => it.kind === req.kind);
		if (!tiene) {
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `items: falta el renglón obligatorio ${req.key} (${req.kind})`,
				cause: { field: 'items' }
			});
		}
	}
	if (categoria === 'venta_oferta') {
		const keys = new Set(
			items
				.filter((it) => it.kind === 'attribute')
				.map((it) => String(((it.data as Record<string, unknown>)?.['key'] as string) ?? '').trim())
		);
		if (!keys.has('precio'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: la venta pide el renglón precio',
				cause: { field: 'items' }
			});
		if (!keys.has('moneda'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: la venta pide el renglón moneda',
				cause: { field: 'items' }
			});
	}
}

/**
 * Esquema de plantilla de una categoría (renglones con kind, key y required).
 * @param categoria Slug de categoría.
 * @returns Esquema (vacío si no hay plantilla).
 * @throws HTTPException 500 si el esquema guardado está corrupto.
 */
/** Símbolo exportado `templateSchemaOf`. */
export const templateSchemaOf = async (
	categoria: string
): Promise<Array<{ kind: string; key: string; required: boolean }>> => {
	const rows = await orm()
		.select({ esquema: sql<string>`${templates.templateSchema}::TEXT`.as('esquema') })
		.from(templates)
		.innerJoin(categories, eq(categories.id, templates.categoryId))
		.where(eq(categories.slug, categoria))
		.limit(1);
	const r = rows[0];
	if (!r) return [];
	try {
		const v = JSON.parse(r.esquema);
		return Array.isArray(v) ? v : [];
	} catch {
		throw new HTTPException(500, { message: 'Error interno del servidor' });
	}
}

// Coerce estricta a boolean: true/false, "true"/"1" y 1; resto es 400.
/**
 * Coerce estricta a booleano (true/false, "true"/"1"/1 y sus falsos).
 * @param nombre Campo (para el error).
 * @param v Valor crudo.
 * @returns Booleano.
 * @throws HTTPException 400 si no es convertible.
 */
/** Símbolo exportado `coerceBoolean`. */
export const coerceBoolean = (nombre: string, v: unknown): boolean => {
	if (v === true || v === 'true' || v === '1' || v === 1) return true;
	if (v === false || v === 'false' || v === '0' || v === 0) return false;
	throw new HTTPException(400, {
		message: 'Datos inválidos: ' + `${ nombre} vale true o false`,
		cause: { field: nombre }
	});
}

/**
 * Entrada cruda para crear una posta (sin HTTP).
 */
export type CreatePostRaw = {
	categoria?: string;
	propiedades?: string[];
	titulo: string;
	cuerpo?: string | null;
	tag?: string | null;
	fotos?: string[] | null;
	regla_resolucion?: string | null;
	precio?: string | null;
	lugar?: string | null;
	flex_price?: unknown;
	disponible?: unknown;
	items?: Array<{ kind: string; label?: string; data: unknown }>;
	estilo?: unknown;
	grupo_slug?: string | null;
	grupo_id?: string | null;
}

// Texto libre 1–120 para precio/lugar; null/vacío lo borra.
const validatePricePlace = (nombre: string, v: unknown): string | null => {
	if (v === undefined || v === null) return null;
	const t = String(v).trim();
	if (!t) return null;
	if (t.length > POST_LIMITS.title.max)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${ nombre} debe medir 1 a 120 caracteres`, cause: { field: nombre } });
	return t;
}

// Niveles PRIV-01 (única lista: el predicado y los servicios la usan, nadie la copia).
/**
 * Niveles de visibilidad de postas (lista única de PRIV-01).
 */
export const VISIBILIDADES = ['publica', 'seguidores', 'cercanos', 'grupo', 'solo_yo'] as const;

// Propósito: validar el nivel al crear/editar; si falla, 400 con campo.
// PRIV-02 no existe: sin ajustes → default publica (comentario, no lectura).
/**
 * Valida el nivel de visibilidad al crear/editar.
 * @param v Valor crudo.
 * @returns Nivel válido.
 * @throws HTTPException 400 si no es un nivel conocido.
 */
/** Símbolo exportado `validateVisibility`. */
export const validateVisibility = (v: unknown): string => {
	const s = typeof v === 'string' ? v.trim() : '';
	if (!(VISIBILIDADES as readonly string[]).includes(s))
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: vale publica, seguidores, cercanos, grupo o solo_yo', cause: { field: 'visibilidad' } });
	return s;
}

// Núcleo del alta (sin HTTP): valida, inserta, difunde creada y devuelve la posta en formato feed.
// PRIV-02: visibilidad ausente = publica (lo define PRIV-03; sin lectura de ajustes).
// La usa POST /posts (con idempotencia y Location afuera).
/**
 * Núcleo del alta: valida, inserta, difunde creada y devuelve la posta en formato feed.
 * @param userId Autor.
 * @param raw Entrada cruda del alta.
 * @returns Posta creada en formato feed.
 * @throws HTTPException 400 si los datos no cumplen.
 */
/** Símbolo exportado `createPostRow`. */
export const createPostRow = async (
	userId: string,
	raw: CreatePostRaw
): Promise<Record<string, unknown>> => {
	const rawProps = Array.isArray(raw.propiedades) ? raw.propiedades.map((p) => String(p)) : [];
	const propiedades = rawProps.filter((p) => isPropiedad(p));
	if (rawProps.length > 0 && propiedades.length !== rawProps.length)
		throw new HTTPException(400, { message: 'Datos inválidos: propiedades: vale mercado, ayuda, aviso o dialogo', cause: { field: 'propiedades' } });
	if (propiedades.length > 4)
		throw new HTTPException(400, { message: 'Datos inválidos: propiedades: como máximo 4', cause: { field: 'propiedades' } });
	// PROP-01 (transición): con propiedades se deriva la categoría legacy para
	// la FK; sin ellas rige el camino viejo (categoria obligatoria).
	const PROP_TO_SLUG: Record<string, string> = { 'mercado': 'venta_oferta', 'ayuda': 'ayuda_mutua', 'aviso': 'alerta_reporte', 'dialogo': 'propuesta' };
	const SLUG_TO_PROP: Record<string, string> = { 'venta_oferta': 'mercado', 'servicio': 'mercado', 'objetos_perdidos': 'ayuda', 'ayuda_mutua': 'ayuda', 'alerta_reporte': 'aviso', 'propuesta': 'aviso', 'lugares': 'aviso' };
	const categoria = propiedades.length > 0 ? (PROP_TO_SLUG[propiedades[0]!] ?? 'alerta_reporte') : (raw.categoria ?? '').trim();
	if (!propiedades.length && !categoria)
		throw new HTTPException(400, { message: 'Datos inválidos: categoria: la categoría es obligatoria', cause: { field: 'categoria' } });
	const titulo = raw.titulo.trim();
	const cuerpo = raw.cuerpo?.trim() || '';
	const tag = raw.tag?.trim() || null;
	const photos = Array.isArray(raw.fotos) ? raw.fotos.map((u) => String(u).trim()).filter(Boolean) : [];
	const regla = raw.regla_resolucion?.trim() || 'expira';
	if (!['consenso', 'claim', 'expira', 'fija'].includes(regla)) {
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'regla_resolucion: vale consenso, claim, expira o fija',
			cause: { field: 'regla_resolucion' }
		});
	}
	const catRows = await orm()
		.select({ id: categories.id })
		.from(categories)
		.where(and(eq(categories.slug, categoria), eq(categories.active, true)))
		.limit(1);
	const category = catRows[0];
	if (!category)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoria: categoría desconocida', cause: { field: 'categoria' } });
	// GRUP-03: autoría en nombre del grupo. PRIV-01 inexistente: sin filtro extra (comentario).
	let groupId: string | null = null;
	const groupSlug = (raw.grupo_slug ?? '').toString().trim() || (raw.grupo_id ?? '').toString().trim() ? ((raw.grupo_slug ?? raw.grupo_id ?? '') as string).trim() : '';
	if (groupSlug) {
		const { groupIdBySlug } = await import('../groups/common.ts');
		const { canActAs } = await import('../groups/common.ts');
		const { userIsAdmin } = await import('../../middleware/auth.ts');
		const gid = /^[0-9a-f-]{36}$/i.test(groupSlug) ? groupSlug : await groupIdBySlug(groupSlug);
		if (!gid) throw new HTTPException(404, { message: 'No encontrado' });
		const isAdmin = await userIsAdmin(userId).catch(() => false);
		if (!(await canActAs(userId, gid, 'publicar', isAdmin)))
			throw new HTTPException(403, { message: 'Prohibido' });
		groupId = gid;
	}
	validateItems(
		(raw.items ?? []) as Array<{ kind: string; data: unknown }>,
		await templateSchemaOf(categoria),
		categoria
	);
	const estilo = JSON.stringify(normalizeStyle(raw.estilo ?? null));
	const precio = validatePricePlace('precio', raw.precio);
	const lugar = validatePricePlace('lugar', raw.lugar);
	const flexPrice = raw.flex_price === undefined ? false : coerceBoolean('flex_price', raw.flex_price);
	const disponible = raw.disponible === undefined ? true : coerceBoolean('disponible', raw.disponible);
// PRIV-04: visibilidad ausente = ajuste visibilidad_default (default publica).
	const visRaw = (raw as unknown as Record<string, unknown>).visibilidad;
	let visibilidad: string;
	if (visRaw === undefined) {
		let defecto = 'publica';
		try {
			const { fetchSettings } = await import('../auth/settings.ts');
			defecto = (await fetchSettings(userId)).visibilidad_default ?? 'publica';
		} catch { /* sin ajustes = publica */ }
		visibilidad = validateVisibility(defecto);
	} else visibilidad = validateVisibility(visRaw);
	// PRIV-03: grupo exige pertenecer a un grupo (grupo_id presente); si no, 400.
	const { isGroupPost } = await import('../../visibility.ts');
	if (isGroupPost(visibilidad) && !groupId)
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: grupo pide publicar en un grupo', cause: { field: 'visibilidad' } });
	if (categoria === 'venta_oferta') {
		if (photos.length === 0)
			throw new HTTPException(400, { message: 'Datos inválidos: fotos: la venta pide al menos 1 foto', cause: { field: 'fotos' } });
	}
	const ins = await orm().transaction(async (tx) => {
		const head = await tx
			.insert(posts)
			.values({
				authorId: userId,
				groupId,
				categoryId: category.id,
				propiedades: propiedades.length > 0 ? propiedades : [SLUG_TO_PROP[categoria] ?? 'aviso'],
				title: titulo,
				body: cuerpo,
				tag,
				photos,
				resolutionRule: regla,
				expiresAt: regla === 'fija' ? null : sql`now() + interval '30 days'`,
				price: precio,
				place: lugar,
				flexPrice,
				available: disponible,
				visibility: visibilidad,
				style: sql`(${estilo}::TEXT)::JSONB`
			} as never)
			.returning({ id: posts.id });
		const fid = head[0]?.id as string | undefined;
		if (!fid) throw new HTTPException(500, { message: 'Error interno del servidor' });
		const itemList = raw.items ?? [];
		for (let i = 0; i < itemList.length; i++) {
			const it = itemList[i]!;
			await tx.insert(postItems).values({
				postId: fid,
				kind: it.kind,
				label: it.label ?? null,
				data: sql`(${JSON.stringify(it.data ?? {})}::TEXT)::JSONB`,
				position: i + 1
			} as never);
		}
		return head;
	});
	const row = ins[0];
	if (!row) throw new HTTPException(500, { message: 'Error interno del servidor' });
	log.info(JSON.stringify({ evento: 'posta creada', ...{ postId: (row as { id: string }).id } }));
	// MED-01: cada foto con id propio se marca usada (INFRA-02 no la purga).
	for (const photo of photos) {
		const { markMediaUsage, ownMediaId } = await import('../media/common.ts');
		const mid = ownMediaId(photo);
		if (mid) await markMediaUsage(mid, `posta:${(row as { id: string }).id}`);
	}
	const active = await activePostById((row as { id: string }).id);
	if (!active) throw new HTTPException(404, { message: 'No encontrado' });
	return { ...postJson(active, await itemsOf((row as { id: string }).id)), adhesiones: {}, mis_adhesiones: [], reacciones: {}, my_reactions: [], guardada: false };
}

/** Items de una posta ordenados por posición, con data parseada. */
export const itemsOf = async (postId: string): Promise<Record<string, unknown>[]> => {
	const rows = await orm()
		.select({
			kind: postItems.kind,
			label: postItems.label,
			data: sql<string>`${postItems.data}::TEXT`.as('data'),
			position: postItems.position
		})
		.from(postItems)
		.where(eq(postItems.postId, postId))
		.orderBy(asc(postItems.position));
	return rows.map((it) => ({ ...it, data: JSON.parse(it.data) }));
}

// Extras del feed por lote (sin N+1): n_mensajes, ultimos_mensajes (máx 2 asc) y n_guardados.
/**
 * Extras del feed por lote (n_mensajes, últimos 2 mensajes y n_guardados).
 * @param ids Ids de postas.
 * @returns Mapa postaId → extras.
 */
/** Símbolo exportado `feedExtras`. */
export const feedExtras = async (ids: string[]): Promise<Record<string, Record<string, unknown>>> => {
	const out: Record<string, Record<string, unknown>> = {};
	for (const id of ids) out[id] = { n_mensajes: 0, ultimos_mensajes: [], n_guardados: 0 };
	if (!ids.length) return out;
	const counts = await orm()
		.select({ postId: postMessages.contextId, total: sql<string>`COUNT(*)`.as('total') })
		.from(postMessages)
		.where(inArray(postMessages.contextId, ids))
		.groupBy(postMessages.contextId);
	for (const c of counts) out[c.postId]!.n_mensajes = Number(c.total);
	const msgs = await orm()
		.select({
			postId: postMessages.contextId,
			cuerpo: postMessages.body,
			createdAt: postMessages.createdAt,
			authorUsername: users.username
		})
		.from(postMessages)
		.innerJoin(users, eq(users.id, postMessages.authorId))
		.where(inArray(postMessages.contextId, ids))
		.orderBy(desc(postMessages.createdAt))
		.limit(ids.length * 2);
	const byPost: Record<string, Array<{ author_username: string; cuerpo: string; created_at: string }>> = {};
	for (const m of msgs) {
		(byPost[m.postId] ??= []).push({
			author_username: m.authorUsername,
			cuerpo: m.cuerpo,
			created_at: m.createdAt instanceof Date ? m.createdAt.toISOString() : String(m.createdAt)
		});
	}
	for (const [id, entryList] of Object.entries(byPost)) out[id]!.ultimos_mensajes = entryList.slice(0, 2).reverse();
	const guards = await orm()
		.select({ postId: postInteractions.postId, total: sql<string>`COUNT(*)`.as('total') })
		.from(postInteractions)
		.where(and(inArray(postInteractions.postId, ids), eq(postInteractions.type, SAVED_TYPE)))
		.groupBy(postInteractions.postId);
	for (const g of guards) out[g.postId]!.n_guardados = Number(g.total);
	return out;
}

// ---- buscar (era services/buscar.ts) ----

/**
 * Filtros de búsqueda de postas (texto, categorías, autor, grupo, fechas, atributo, orden, origen).
 */
export type PostFilters = {
	text?: string | null;
	categories?: string[];
	/** PROP-01: filtra por propiedades (operador && de Postgres). */
	propiedades?: string[];
	autor?: string | null;
	grupo?: string | null;
	desde?: string | null;
	hasta?: string | null;
	atributoKey?: string | null;
	atributoValor?: string | null;
	orden?: 'nuevas' | 'vencen-pronto' | 'vencen_pronto';
	guardadasPor?: string | null;
	origen?: 'siguiendo' | null;
}

// Propósito: una sola consulta de listado para feed, mapa/buscar, guardados y
// perfiles. Solo vigentes+no borradas; SOC-02: excluye autores bloqueados o
// silenciados por el visor. Lote sin N+1. SOC-04: origen=siguiendo limita a
// autores seguidos (sigue/aceptado) o posts de groups donde soy miembro
// activo; sin visor devuelve vacío (el frontend invita a login). La
// visibilidad (PRIV-01) y la exclusión de silenciados/bloqueados se aplican
// igual que en el feed global.
/**
 * Única consulta de listado (feed, buscar, guardados, perfiles): solo vigentes, con visibilidad y exclusión de bloqueados/silenciados.
 * @param filtros Filtros de búsqueda.
 * @param visor Visor o null.
 * @param limit Cuántas traer.
 * @param offset Desde dónde.
 * @returns Filas y total.
 */
/** Símbolo exportado `searchPosts`. */
export const searchPosts = async (
	filtros: PostFilters,
	visor: string | null,
	limit: number,
	offset: number
): Promise<{ rows: Record<string, unknown>[]; total: string }> => {
	const conds = [vigente(), visibleTo(visor)];
	if (filtros?.origen === 'siguiendo') {
		if (!visor) return { rows: [], total: '0' };
		const v = sql`${visor}::uuid`;
		conds.push(
			sql`(EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'sigue' AND "vinculos"."estado" = 'aceptado') OR ("postas"."grupo_id" IS NOT NULL AND EXISTS (SELECT 1 FROM "grupo_miembros" WHERE "grupo_miembros"."grupo_id" = "postas"."grupo_id" AND "grupo_miembros"."user_id" = ${v} AND "grupo_miembros"."estado" = 'activo')))`
		);
	}
	if (visor) {
		const { blockedWith, mutedIds } = await import('../../../api/modules/social/index.ts');
		const [b, s] = await Promise.all([blockedWith(visor), mutedIds(visor)]);
		const excl = new Set([...b, ...s]);
		if (excl.size > 0) {
			const ids = [...excl].map((id) => sql`${id}::uuid`);
			conds.push(sql`${posts.authorId} NOT IN (${sql.join(ids, sql`, `)})`);
		}
	}
	const f = filtros ?? {};
	if (f.categories?.length) conds.push(inArray(categories.slug, f.categories));
	if (f.propiedades?.length) conds.push(sql`${posts.propiedades} && ARRAY[${sql.join(f.propiedades.map((p) => sql`${p}`), sql`, `)}]`);
	if (f.autor) conds.push(sql`lower(${users.username}) = lower(${f.autor})`);
	if (f.grupo) conds.push(sql`(lower(${groups.slug}) = lower(${f.grupo}))`);
	if (f.desde) {
		const d = new Date(f.desde);
		if (!Number.isNaN(d.getTime())) conds.push(gte(posts.createdAt, d));
	}
	if (f.hasta) {
		const d = new Date(f.hasta);
		if (!Number.isNaN(d.getTime())) conds.push(lte(posts.createdAt, d));
	}
	if (f.text) {
		const q = `%${f.text.trim()}%`;
		conds.push(
			or(
				ilike(posts.title, q),
				ilike(posts.body, q),
				ilike(users.username, q),
				ilike(users.bio, q)
			)!
		);
	}
	const filtro = and(...conds)!;
	let q = baseFeedRows();
	if (f.guardadasPor)
		q = q.innerJoin(
			postInteractions,
			and(
				eq(postInteractions.postId, posts.id),
				eq(postInteractions.type, SAVED_TYPE)
			)
		) as typeof q;
	// Filtro por atributo visible del autor: EXISTS sobre user_atributos.
	const tieneFiltroAtributo = !!(f.atributoKey?.trim());
	const ordenVencen = f.orden === 'vencen-pronto' || f.orden === 'vencen_pronto';
	const ordenSql =
		f.guardadasPor
			? sql`"posta_interacciones"."created_at" DESC`
			: ordenVencen
				? sql`"postas"."expires_at" ASC NULLS LAST, "postas"."created_at" DESC`
				: sql`"postas"."created_at" DESC`;
	const condsFinal = [filtro];
	if (f.guardadasPor) condsFinal.push(eq(postInteractions.userId, f.guardadasPor));
	if (tieneFiltroAtributo) {
		const key = f.atributoKey!.trim().toLowerCase();
		const valor = f.atributoValor?.trim();
		condsFinal.push(
			sql`EXISTS (SELECT 1 FROM "user_atributos" WHERE "user_atributos"."user_id" = "postas"."author_id" AND lower("user_atributos"."clave") = lower(${ key}) AND "user_atributos"."visible" = true${valor ? sql` AND "user_atributos"."valor" ILIKE ${'%' + valor + '%'}` : sql``})`
		);
	}
	const rows = await q
		.where(and(...condsFinal)!)
		.orderBy(ordenSql)
		.limit(limit)
		.offset(offset);
	// Total con los mismos filtros (joins espejo de la consulta principal).
	let total = '0';
	if (f.guardadasPor) {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(posts)
			.innerJoin(
				postInteractions,
				and(
					eq(postInteractions.postId, posts.id),
					eq(postInteractions.type, SAVED_TYPE)
				)
			)
			.innerJoin(users, eq(users.id, posts.authorId))
			.innerJoin(categories, eq(categories.id, posts.categoryId))
			.leftJoin(groups, eq(groups.id, posts.groupId))
			.where(and(...condsFinal)!);
		total = String(c[0]?.total ?? '0');
	} else if (tieneFiltroAtributo) {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(posts)
			.innerJoin(users, eq(users.id, posts.authorId))
			.innerJoin(categories, eq(categories.id, posts.categoryId))
			.leftJoin(groups, eq(groups.id, posts.groupId))
			.where(and(...condsFinal)!);
		total = String(c[0]?.total ?? '0');
	} else {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(posts)
			.innerJoin(users, eq(users.id, posts.authorId))
			.innerJoin(categories, eq(categories.id, posts.categoryId))
			.leftJoin(groups, eq(groups.id, posts.groupId))
			.where(and(...conds)!);
		total = String(c[0]?.total ?? '0');
	}
	const normalizadas = (rows as Record<string, unknown>[]).map((r) => normalizeRowExport(r));
	const ids = normalizadas.map((r) => (r as PostRow).id);
	const [extras, social, guardadasSet] = await Promise.all([
		feedExtras(ids),
		enrichSocial(normalizadas as unknown as Parameters<typeof enrichSocial>[0], visor),
		visor && ids.length ? savedSetOf(visor, ids) : Promise.resolve(new Set<string>())
	]);
	void asc;
	void userAttributes;
	// POST-06: n_guardados solo lo ve el autor; al resto se le oculta (0).
	// Guardar no avisa al autor: acá no hay notificación alguna.
	return {
		rows: normalizadas.map((r) => {
			const row = r as PostRow;
			const ex = { ...(extras[row.id] ?? {}) };
			if (visor !== (row as unknown as Record<string, unknown>).author_id) ex.n_guardados = 0;
			return {
				...postJson(row),
				...ex,
				...(social[row.id] ?? {}),
				guardada: visor ? guardadasSet.has(row.id) : false
			};
		}),
		total
	};
}

// ---- autoria (era services/autoria.ts) ----

// Propósito: autor o quien puede publicar por el grupo (GRUP-03).
// GRUP-03: la posta de grupo se edita con puedeActuarComo('publicar'); la propia, el autor.
// PRIV-01 inexistente: sin filtro extra (comentario).
/**
 * Guard de autoría: deja pasar al autor o a quien puede publicar por el grupo.
 * @returns Middleware Hono (ajena → 403, borrada/inexistente → 404).
 */
export const requireAuthorOrGroupRole = () => {
	return async (c: Context, next: Next): Promise<Response | void> => {
		const me = userOf(c);
		let id: string;
		try {
			id = c.req.param('id') ?? '';
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		let f: { authorId: string; groupId: string | null; deleted: boolean } | undefined;
		try {
			const rows = await orm()
				.select({ authorId: posts.authorId, groupId: posts.groupId, deleted: posts.deleted })
				.from(posts)
				.where(eq(posts.id, id))
				.limit(1);
			f = rows[0];
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		if (!f) throw new HTTPException(404, { message: 'No encontrado' });
		if (f.authorId === me.userId) {
			await next();
			return;
		}
		if (f.groupId) {
			const { canActAs } = await import('../groups/common.ts');
			const { userIsAdmin } = await import('../../middleware/auth.ts');
			const isAdmin = await userIsAdmin(me.userId).catch(() => false);
			if (await canActAs(me.userId, f.groupId, 'publicar', isAdmin)) {
				await next();
				return;
			}
		}
		throw new HTTPException(f.deleted ? 404 : 403, {
			message: f.deleted ? 'No encontrado' : 'Prohibido'
		});
	};
}

// ---- detalle (era services/detalle.ts) ----


// PRIV-02: el detalle resuelve el visor con su rol (el admin siempre ve).
// userId string = compat (rol se lee una vez); Visor = ya resuelto.
const viewerOf = async (userId: string | Viewer | null): Promise<string | Viewer> => {
	if (!userId || typeof userId !== 'string') return userId;
	const { orm } = await import('../../../db.ts');
	const { roles, users } = await import('../../../schema.ts');
	const { and, eq } = await import('drizzle-orm');
	const rows = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	return { id: userId, rol: rows[0]?.rol ?? 'user' };
}

// Detalle público (vigente aunque resuelta); 404 único sin oráculo:
// inexistente, borrada, vencida o invisible (PRIV-01: puedeVer) dan el mismo 404.
// La vista cuenta 1 vez por visitante cada 24h (nunca el autor); la lectura
// sale primero y la escritura no la bloquea (se suma después de leer).
// userId opcional: sin sesión mis_adhesiones es [] y guardada es false.
/**
 * Detalle público de la posta (vigente aunque resuelta; cuenta la vista 1 vez por visitante cada 24h).
 * @param id Posta.
 * @param userId Visor (id, Viewer o null).
 * @param ip IP para dedup de vistas.
 * @returns Detalle con adhesiones, guardada y vive_en del autor.
 * @throws HTTPException 404 único si no existe, borrada, vencida o invisible.
 */
/** Símbolo exportado `viewPost`. */
export const viewPost = async (
	id: string,
	userId: string | Viewer | null = null,
	ip = 'unknown'
): Promise<Record<string, unknown>> => {
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const { canSee } = await import('../../visibility.ts');
	const visor = await viewerOf(userId);
	const ok = await canSee(visor, {
		authorId: (r as unknown as Record<string, string>).author_id,
		visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
		grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
		autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
		grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico'
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	const vid = typeof visor === 'string' ? visor : (visor?.id ?? null);
	if (vid && vid !== (r as unknown as Record<string, string>).author_id) {
		const { blockedBetween } = await import('../../../api/modules/social/index.ts');
		if (await blockedBetween(vid, (r as unknown as Record<string, string>).author_id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const [counts, mine, homeVal, guardadas, reactionCounts, reactionMine] = await Promise.all([
		respondCounts([id]),
		vid ? mineResponds(vid, [id]) : Promise.resolve({} as Record<string, string[]>),
		homeOf([r.author_id]),
		vid ? savedSetOf(vid, [id]) : Promise.resolve(new Set<string>()),
		reactCounts([id]),
		vid ? mineReacts(vid, [id]) : Promise.resolve({} as Record<string, string[]>)
	]);
	const sumo = await recordView(id, r.author_id, vid, ip);
	const vistas = r.vistas + (sumo ? 1 : 0);
	return {
		...postJson({ ...r, vistas }, await itemsOf(id)),
		adhesiones: counts[id] ?? {},
		mis_adhesiones: vid ? (mine[id] ?? []) : [],
		reacciones: reactionCounts[id] ?? {},
		my_reactions: vid ? (reactionMine[id] ?? []) : [],
		guardada: vid ? guardadas.has(id) : false,
		author_vive_en: homeVal[r.author_id] ?? null
	};
}

// ---- editar (era services/editar.ts) ----


// Texto libre 1–120; null/vacío lo borra.
const text120 = (nombre: string, v: unknown): string | null => {
	if (v === undefined || v === null) return null;
	const t = String(v).trim();
	if (!t) return null;
	if (t.length > POST_LIMITS.title.max)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${ nombre} debe medir 1 a 120 caracteres` });
	return t;
}

// Edita la posta (la autoría la exige el guard único: ajena es 403).
/**
 * Edita la posta (solo claves enviadas; autoría ya exigida por el guard).
 * @param userId Autor.
 * @param id Posta.
 * @param raw Campos a editar.
 * @returns Posta editada en formato feed.
 * @throws HTTPException 400 sin nada para editar o dato inválido; 404 si no existe.
 */
/** Símbolo exportado `editPost`. */
export const editPost = async (
	userId: string,
	id: string,
	raw: {
		categoria?: string;
		titulo?: string;
		cuerpo?: string;
		tag?: string | null;
		fotos?: string[] | null;
		precio?: string | null;
		lugar?: string | null;
		flex_price?: unknown;
		disponible?: unknown;
		visibilidad?: unknown;
		estilo?: unknown;
	}
): Promise<Record<string, unknown>> => {
	const keys = [
		'categoria',
		'titulo',
		'cuerpo',
		'tag',
		'fotos',
		'precio',
		'lugar',
		'flex_price',
		'disponible',
		'visibilidad',
		'estilo'
	] as const;
	if (keys.every((k) => raw[k] === undefined))
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'nada para editar' });
	let categoriaId: string | null = null;
	if (raw.categoria !== undefined) {
		const rows = await orm()
			.select({ id: categories.id })
			.from(categories)
			.where(and(eq(categories.slug, raw.categoria.trim()), eq(categories.active, true)))
			.limit(1);
		if (!rows[0])
			throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoría desconocida' });
		categoriaId = rows[0].id;
	}
	const estiloTxt = raw.estilo === undefined ? null : JSON.stringify(normalizeStyle(raw.estilo));
	// GRUP-03: la autoría la exige el guard único (requireAuthorOrGroupRole);
	// el servicio no revalida autoría (FUND-04, POST-03).
	// Solo las claves enviadas entran al SET (COALESCE de a una, misma semántica cruda).
	const cambios: Record<string, unknown> = {};
	if (categoriaId !== null) cambios['categoryId'] = categoriaId;
	if (raw.titulo !== undefined) cambios['title'] = raw.titulo.trim();
	if (raw.cuerpo !== undefined) cambios['body'] = raw.cuerpo.trim();
	if (raw.tag !== undefined) cambios['tag'] = raw.tag?.trim() || null;
	if (raw.fotos !== undefined) cambios['photos'] = Array.isArray(raw.fotos) ? raw.fotos.map((u) => String(u).trim()).filter(Boolean) : [];
	if (raw.precio !== undefined) cambios['price'] = text120('precio', raw.precio);
	if (raw.lugar !== undefined) cambios['place'] = text120('lugar', raw.lugar);
	if (raw.flex_price !== undefined) cambios['flexPrice'] = coerceBoolean('flex_price', raw.flex_price);
	if (raw.disponible !== undefined) cambios['available'] = coerceBoolean('disponible', raw.disponible);
	// PRIV-01: cambio inmediato a lo ya publicado (el predicado lee la columna en cada consulta).
	// PRIV-03: pasar a grupo sin grupo asociado es 400 (solo se puede editar visibilidad, no el grupo).
	if (raw.visibilidad !== undefined) {
		const v = validateVisibility(raw.visibilidad);
		const { isGroupPost } = await import('../../visibility.ts');
		if (isGroupPost(v)) {
			const rows = await orm().select({ groupId: posts.groupId }).from(posts).where(and(eq(posts.id, id), eq(posts.deleted, false))).limit(1);
			if (!rows[0]?.groupId)
				throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: grupo pide publicar en un grupo', cause: { field: 'visibilidad' } });
		}
		cambios['visibility'] = v;
	}
	if (estiloTxt !== null) cambios['style'] = sql`(${estiloTxt}::TEXT)::JSONB`;
	cambios['updatedAt'] = sql`now()`;
	const devueltas = await orm()
		.update(posts)
		.set(cambios as never)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.returning({ id: posts.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	log.info(JSON.stringify({ evento: 'posta editada', ...{ postId: id } }));
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return postJson(r);
}

// ---- borrar (era services/borrar.ts) ----


// Archiva la posta propia o la del grupo con permiso (GRUP-03).
// Propósito: baja lógica idempotente; qué falla si: segunda vez era 404.
// Efecto: borrada desaparece del feed/guardados/búsqueda, 200 siempre al dueño.
/**
 * Archiva la posta (baja lógica idempotente; ya borrada con permiso → 200).
 * @param userId Dueño o con permiso.
 * @param id Posta.
 * @throws HTTPException 404 si inexistente/ajena.
 */
/** Símbolo exportado `deletePostRow`. */
export const deletePostRow = async (userId: string, id: string): Promise<void> => {
	// El guard único ya exigió autoría (FUND-04); acá no se revalida.
	const devueltas = await orm()
		.update(posts)
		.set({ deleted: true, deletedAt: sql`now()` })
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.returning({ id: posts.id });
	if (devueltas.length > 0) {
		log.info(JSON.stringify({ evento: 'posta borrada', ...{ postId: id } }));
		return;
	}
	// Idempotente: ya borrada y con permiso da 200; inexistente/ajena da 404
	// (el guard deja pasar la propia borrada para llegar acá).
	const rows = await orm()
		.select({ id: posts.id })
		.from(posts)
		.where(eq(posts.id, id))
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	void userId;
	return;
}

// ---- resolver (era services/resolver.ts) ----


// SOC-13: avisa a adheridos y guardados (una vez por usuario, sin el autor).
/**
 * Avisa la resolución a adheridos y guardados (una vez por usuario, sin el autor; best-effort).
 * @param postId Posta resuelta.
 */
export const notifyResolved = async (postId: string): Promise<void> => {
	try {
		const { postInteractions, posts: tablaPostas } = await import('../../../schema.ts');
		const { notify } = await import('../../../api/modules/social/index.ts');
		const p = await orm().select({ authorId: tablaPostas.authorId }).from(tablaPostas).where(eq(tablaPostas.id, postId)).limit(1);
		const autor = p[0]?.authorId ?? null;
		const rows = await orm().select({ userId: postInteractions.userId }).from(postInteractions).where(eq(postInteractions.postId, postId));
		const vistos = new Set<string>();
		for (const f of rows) {
			if (f.userId === autor || vistos.has(f.userId)) continue;
			vistos.add(f.userId);
			await notify({ destinatario: f.userId, type: 'resuelta', actor: autor, objectType: 'posta', objectId: postId, agrupaKey: `resuelta:${postId}` });
		}
	} catch { /* resolver ya quedó; el aviso es secundario */ }
}

// POST-08: con `claim`, `resolved_by` es la primera persona adherida que se la
// lleva; sin adhesiones, el autor.

// Marca resuelta la posta (el guard único soloAutor ya verificó autoría en la
// ruta; acá no se re-chequea dueño). Expira se cierra sola: 400. Fija nunca
// vence (expires_at null). Idempotente: resuelta dos veces responde 200.
/**
 * Marca resuelta la posta (claim → resolved_by es el primer adherido; expira no se marca).
 * @param userId Quien resuelve.
 * @param id Posta.
 * @returns Posta en formato feed.
 * @throws HTTPException 400 si la regla expira se cierra sola; 404 si no existe.
 */
/** Símbolo exportado `resolvePostRow`. */
export const resolvePostRow = async (userId: string, id: string): Promise<Record<string, unknown>> => {
	const rows = await orm()
		.select({ reglaResolucion: posts.resolutionRule, resolved: posts.resolved })
		.from(posts)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.limit(1);
	const est = rows[0];
	if (!est) throw new HTTPException(404, { message: 'No encontrado' });
	if (est.resolved) {
		const r = await postDetailById(id);
		if (!r) throw new HTTPException(404, { message: 'No encontrado' });
		return postJson(r);
	}
	if (est.reglaResolucion === 'expira')
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'la regla expira se cierra sola, no se marca'
		});
	let resolvedBy = userId;
	if (est.reglaResolucion === 'claim') {
		const { postInteractions: inter } = await import('../../../schema.ts');
		const adh = await orm()
			.select({ userId: inter.userId })
			.from(inter)
			.where(and(eq(inter.postId, id), like(inter.type, 'adhesion:%')))
			.orderBy(asc(inter.createdAt))
			.limit(1);
		if (adh[0]?.userId) resolvedBy = adh[0].userId;
	}
	await orm()
		.update(posts)
		.set({ resolved: true, resolvedBy })
		.where(
			and(
				eq(posts.id, id),
				eq(posts.deleted, false),
				eq(posts.resolved, false),
				or(isNull(posts.expiresAt), gt(posts.expiresAt, sql`now()`))
			)
		);
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	await notifyResolved(id);
	return postJson(r);
}

// ---- listar (era services/listar.ts) ----


// Cartelera activa con paginado (limit/offset ya acotados por paginacion()).
/**
 * Cartelera activa paginada (delega en searchPosts).
 * @param limit Cuántas traer.
 * @param offset Desde dónde.
 * @param userId Visor o null.
 * @returns Filas y total.
 */
/** Símbolo exportado `listPostsPage`. */
export const listPostsPage = async (
	limit: number,
	offset: number,
	userId: string | null = null
): Promise<{ rows: Record<string, unknown>[]; total: string }> => {
	return searchPosts({}, userId, limit, offset);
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
// ---- mensajes (era services/mensajes.ts) ----


const visible = () => {
	return and(
		eq(posts.deleted, false),
		or(isNull(posts.expiresAt), gt(posts.expiresAt, sql`now()`))
	);
}

const requireVisiblePost = async (id: string): Promise<void> => {
	const rows = await orm()
		.select({ id: posts.id })
		.from(posts)
		.where(and(eq(posts.id, id), visible()))
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
}

const postAuthorOf = async (id: string): Promise<string | null> => {
	const rows = await orm().select({ authorId: posts.authorId }).from(posts).where(eq(posts.id, id)).limit(1);
	return rows[0]?.authorId ?? null;
}

// Chat: lista paginada (más nuevos al final; limit/offset cargan hacia atrás).
// Misma guarda que el detalle público: invisible o bloqueado con el autor →
// 404 sin oráculo (anónimo solo ve postas públicas). Los mensajes son
// públicos para quien ve la posta.
/**
 * Chat de la posta paginado (más nuevos al final; bloqueado o invisible → 404).
 * @param id Posta.
 * @param userId Visor o null.
 * @param page Límite y offset.
 * @returns Mensajes y total.
 * @throws HTTPException 404 si la posta no es visible o hay bloqueo.
 */
/** Símbolo exportado `listMessageRows`. */
export const listMessageRows = async (
	id: string,
	userId: string | null = null,
	page: { limit?: number; offset?: number } = {}
): Promise<{ mensajes: Record<string, unknown>[]; total: number }> => {
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const { canSee } = await import('../../visibility.ts');
	const visor = await viewerOf(userId);
	const ok = await canSee(visor, {
		authorId: (r as unknown as Record<string, string>).author_id,
		visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
		grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
		autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
		grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico'
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	if (userId) {
		const autor = (r as unknown as Record<string, string>).author_id;
		if (autor && autor !== userId) {
			const { blockedBetween } = await import('../../../api/modules/social/index.ts');
			if (await blockedBetween(userId, autor)) throw new HTTPException(404, { message: 'No encontrado' });
		}
	}
	const limit = Math.min(50, Math.max(1, page.limit ?? 50));
	const offset = Math.max(0, page.offset ?? 0);
	const totalRows = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(postMessages)
		.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta'), eq(postMessages.deleted, false)));
	const total = Number(totalRows[0]?.n ?? 0);
	const rows = await orm()
		.select({
			id: postMessages.id,
			author_id: postMessages.authorId,
			author_username: users.username,
			cuerpo: postMessages.body,
			parent_id: postMessages.parentId,
			editado_at: postMessages.editedAt,
			created_at: postMessages.createdAt
		})
		.from(postMessages)
		.innerJoin(users, eq(users.id, postMessages.authorId))
		.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta'), eq(postMessages.deleted, false)))
		.orderBy(asc(postMessages.createdAt), asc(postMessages.id))
		.limit(limit)
		.offset(offset);
	return { mensajes: rows as Record<string, unknown>[], total };
}

// Chat: publica un mensaje con detecciones del lector (POST-16: bloqueado → 404 sin oráculo).
// POST-14: parentId opcional — el padre debe ser un mensaje vivo de la misma posta;
// se camina la cadena de padres y más de MAX_THREAD_DEPTH (20) niveles es 400.
/** Tope de anidamiento del hilo (POST-14): más niveles es 400. */
export const MAX_THREAD_DEPTH = 20;

/** Profundidad del mensaje (0 = raíz); 400 si el padre es ajeno o se supera el tope. */
export const threadDepthOf = async (parentId: string | null, id: string): Promise<number> => {
	if (!parentId) return 0;
	let depth = 0;
	let current: string | null = parentId;
	const seen = new Set<string>();
	while (current) {
		if (seen.has(current))
			throw new HTTPException(400, { message: 'Datos inválidos: padre: ciclo en el hilo', cause: { field: 'parent_id' } });
		seen.add(current);
		const rows: Array<{ contextId: string; contextType: string; deleted: boolean; parentId: string | null }> = await orm()
			.select({ contextId: postMessages.contextId, contextType: postMessages.contextType, deleted: postMessages.deleted, parentId: postMessages.parentId })
			.from(postMessages)
			.where(eq(postMessages.id, current))
			.limit(1);
		const p = rows[0];
		if (!p || p.contextId !== id || p.contextType !== 'posta' || p.deleted)
			throw new HTTPException(400, { message: 'Datos inválidos: padre: debe ser un mensaje de esta posta', cause: { field: 'parent_id' } });
		depth += 1;
		if (depth > MAX_THREAD_DEPTH)
			throw new HTTPException(400, { message: `Datos inválidos: padre: el hilo no puede pasar los ${MAX_THREAD_DEPTH} niveles`, cause: { field: 'parent_id' } });
		current = p.parentId;
	}
	return depth;
}

/**
 * Publica un mensaje en el chat de la posta (avisa a autor y participantes, publica evento).
 * @param userId Autor del mensaje.
 * @param id Posta.
 * @param cuerpoRaw Texto crudo.
 * @param parentId Padre del hilo o null (raíz).
 * @returns Mensaje creado y detecciones del lector.
 * @throws HTTPException 404 si la posta no es visible o hay bloqueo.
 */
 /** Símbolo exportado `createMessageRow`. */
export const createMessageRow = async (
	userId: string,
	id: string,
	cuerpoRaw: string,
	parentId: string | null = null
): Promise<{ mensaje: Record<string, unknown>; detecciones: ReturnType<typeof readMessage> }> => {
	await requireVisiblePost(id);
	const autor = await postAuthorOf(id);
	if (autor && autor !== userId) {
		const { blockedBetween } = await import('../../../api/modules/social/index.ts');
		if (await blockedBetween(userId, autor)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const cuerpo = validateBody(cuerpoRaw);
	await threadDepthOf(parentId, id);
	const ins = await orm()
		.insert(postMessages)
		.values({ contextType: "posta" as const, contextId: id, authorId: userId, body: cuerpo, parentId })
		.returning({
			id: postMessages.id,
			author_id: postMessages.authorId,
			cuerpo: postMessages.body,
			parent_id: postMessages.parentId,
			editado_at: postMessages.editedAt,
			created_at: postMessages.createdAt
		});
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	const filaAutor = await orm()
		.select({ username: users.username })
		.from(users)
		.where(eq(users.id, userId));
	(msg as Record<string, unknown>)['author_username'] = filaAutor[0]?.username ?? '';
	// SOC-06: avisa al autor y a cada participante del hilo, sin autoaviso
	// (notify() ya filtra uno mismo, bloqueados y silenciados).
	try {
		const { notify } = await import('../../../api/modules/social/index.ts');
		const hilos = await orm()
			.select({ authorId: postMessages.authorId })
			.from(postMessages)
			.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta')));
		const destinos = new Set<string>();
		if (autor && autor !== userId) destinos.add(autor);
		for (const h of hilos) if (h.authorId !== userId) destinos.add(h.authorId);
		for (const d of destinos)
			await notify({ destinatario: d, type: 'mensaje_posta', actor: userId, objectType: 'posta', objectId: id, agrupaKey: `msg:${id}` });
		// INFRA-04: el cuerpo del mensaje de posta también viaja (el aviso ya publicó).
		try {
			const { publish } = await import('../../../api/modules/events/index.ts');
			for (const d of destinos)
				await publish(d, { type: 'mensaje_posta', datos: { posta_id: id, mensaje_id: msg.id, cuerpo: msg.cuerpo } });
		} catch { /* el mensaje ya quedó */ }
	} catch { /* el mensaje ya quedó */ }
	return { mensaje: msg as Record<string, unknown>, detecciones: readMessage(cuerpo) };
}

// Edita el propio mensaje dentro de los 15 minutos; ajeno → 403 (sin oráculo:
// el recurso es público para quien ve la posta). El admin modera sin plazo.
/**
 * Edita el propio mensaje del chat dentro de 15 minutos (admin modera sin plazo).
 * @param userId Autor.
 * @param id Posta.
 * @param mensajeId Mensaje.
 * @param cuerpoRaw Nuevo texto.
 * @returns Fila actualizada.
 * @throws HTTPException 403 si es ajeno; 404 si no visible.
 */
/** Símbolo exportado `editMessageRow`. */
export const editMessageRow = async (
	userId: string,
	id: string,
	mensajeId: string,
	cuerpoRaw: string
): Promise<Record<string, unknown>> => {
	await requireVisiblePost(id);
	const { userIsAdmin } = await import('../../middleware/auth.ts');
	const admin = await userIsAdmin(userId).catch(() => false);
	return editWithDeadline(mensajeId, userId, cuerpoRaw, { contexto: 'posta', contextoId: id, ajeno: 403, admin });
}

// Borra el propio mensaje (baja física: sin columnas de borrado en el schema);
// ajeno → 403, salvo admin que modera.
/**
 * Borra un mensaje del chat (baja física; admin borra ajeno).
 * @param userId Quien borra.
 * @param id Posta.
 * @param mensajeId Mensaje.
 * @throws HTTPException 403 si es ajeno; 404 si no visible.
 */
/** Símbolo exportado `deleteMessageRow`. */
export const deleteMessageRow = async (userId: string, id: string, mensajeId: string): Promise<void> => {
	await requireVisiblePost(id);
	const { userIsAdmin } = await import('../../middleware/auth.ts');
	const admin = await userIsAdmin(userId).catch(() => false);
	return deleteOwn(mensajeId, userId, { contexto: 'posta', contextoId: id, ajeno: 403, fisico: true, admin });
}

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat.
/**
 * Fija el encuentro (solo autor o participantes): agrega items y deja constancia en el chat.
 * @param userId Quien lo fija.
 * @param id Posta.
 * @param lugarRaw Lugar crudo.
 * @param cuandoRaw Cuándo crudo.
 * @returns Mensaje de constancia creado.
 * @throws HTTPException 400 si lugar/cuándo no miden 1–200; 404 si no participa o no existe.
 */
/** Símbolo exportado `setMeetupRow`. */
export const setMeetupRow = async (
	userId: string,
	id: string,
	lugarRaw: string,
	cuandoRaw: string
): Promise<Record<string, unknown>> => {
	const lugar = lugarRaw.trim();
	const cuando = cuandoRaw.trim();
	if (!lugar || [...lugar].length > MESSAGE_LIMITS.meetup.max || !cuando || [...cuando].length > MESSAGE_LIMITS.meetup.max) {
		throw fieldError(!lugar ? 'lugar' : [...lugar].length > MESSAGE_LIMITS.meetup.max ? 'lugar' : 'cuando', 'lugar y cuándo deben medir 1 a 200 caracteres');
	}
	const autorRows = await orm()
		.select({ authorId: posts.authorId })
		.from(posts)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.limit(1);
	const autor = autorRows[0];
	if (!autor) throw new HTTPException(404, { message: 'No encontrado' });
	const participo =
		autor.authorId === userId ||
		(
			await orm()
				.select({ id: postMessages.id })
				.from(postMessages)
				.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta'), eq(postMessages.authorId, userId)))
				.limit(1)
		).length > 0;
	if (!participo) throw new HTTPException(404, { message: 'No encontrado' });
	const maxRows = await orm()
		.select({ m: sql<string>`COALESCE(MAX(${postItems.position}), 0)`.as('m') })
		.from(postItems)
		.where(eq(postItems.postId, id));
	const pos = Number(maxRows[0]?.m ?? 0) + 1;
	await orm().insert(postItems).values([
		{
			postId: id,
			kind: 'date',
			label: 'encuentro',
			data: sql`(${JSON.stringify({ start: cuando })}::TEXT)::JSONB`,
			position: pos
		},
		{
			postId: id,
			kind: 'attribute',
			label: 'lugar',
			data: sql`(${JSON.stringify({ key: 'lugar_encuentro', value: lugar })}::TEXT)::JSONB`,
			position: pos + 1
		}
	] as typeof postItems.$inferInsert[]);
	const ins = await orm()
		.insert(postMessages)
		.values({ contextType: "posta" as const, contextId: id, authorId: userId, body: `encuentro fijado: ${lugar} — ${cuando}` })
		.returning({
			id: postMessages.id,
			author_id: postMessages.authorId,
			cuerpo: postMessages.body,
			created_at: postMessages.createdAt
		});
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	return msg as Record<string, unknown>;
}

// ---- lector (era services/lector.ts) ----

/**
 * Detección del lector sobre un mensaje (tipo, resumen y acción).
 */
export type Detection = {
	type: string;
	resumen: string;
	accion: string;
}

const stripAccents = (s: string): string => {
	return s
		.toLowerCase()
		.replace(/[áàäâ]/g, 'a')
		.replace(/[éèëê]/g, 'e')
		.replace(/[íìïî]/g, 'i')
		.replace(/[óòöô]/g, 'o')
		.replace(/[úùüû]/g, 'u')
		.replace(/ñ/g, 'n');
}

const tiene = (norm: string, keys: string[]): boolean => keys.some((k) => norm.includes(k));

const extractAfter = (norm: string, keys: string[]): string | null => {
	for (const k of keys) {
		const pos = norm.indexOf(k);
		if (pos >= 0) {
			const resto = norm
				.slice(pos + k.length)
				.trim()
				.replace(/^[:\- ]+/, '')
				.trim();
			if (resto) return resto.slice(0, 80).trim();
		}
	}
	return null;
}

const hasTime = (norm: string): boolean =>
	/\d{1,2}:\d{2}/.test(norm) ||
	/\b\d{1,2}\s?hs?\b/.test(norm) ||
	tiene(norm, ['a las ']);

const hasDay = (norm: string): boolean =>
	tiene(norm, ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'manana', 'pasado manana', 'hoy']);

const hasPlace = (norm: string): boolean =>
	tiene(norm, ['plaza', 'parque', 'esquina', 'estacion', 'shopping', 'bar ', 'cafe', 'local', 'puerta', 'entrada', 'salida', 'casa', 'laburo', 'trabajo', 'facultad', 'escuela', 'colegio', 'club', 'cancha', 'iglesia', 'plazoleta', 'avenida', 'av ', 'calle ']);

/** Lee un mensaje y propone detecciones (vacío si no ve nada). */
export const readMessage = (cuerpo: string): Detection[] => {
	const norm = stripAccents(cuerpo);
	const out: Detection[] = [];
	if (tiene(norm, ['no puedo', 'cancelo', 'cancela', 'no voy', 'no va a poder', 'se suspende'])) {
		out.push({
			type: 'cancelacion',
			resumen: 'el vecino avisa que no puede',
			accion: 'registrar_cancelacion'
		});
	}
	if (
		tiene(norm, [
			'nos vemos',
			'manana',
			'hora',
			'lugar',
			'en punto',
			'a las',
			'paso a buscar',
			'te espero'
		]) ||
		(hasTime(norm) && (hasDay(norm) || hasPlace(norm)))
	) {
		const detalle = extractAfter(norm, ['nos vemos en ', 'nos vemos ', 'en ', 'a las ']);
		out.push({
			type: 'acuerdo',
			resumen: detalle ? `acuerdo: ${detalle}` : 'acuerdo de encuentro',
			accion: 'fijar_encuentro'
		});
	}
	if (
		tiene(norm, [
			'gracias',
			'me llego',
			'entregado',
			'listo',
			'recibido',
			'ya lo tengo',
			'todo bien'
		])
	) {
		out.push({
			type: 'entrega',
			resumen: 'el vecino confirma la entrega',
			accion: 'proponer_cierre'
		});
	}
	return out;
}

// ---- plantilla (era services/plantilla.ts) ----

/**
 * Plantilla de una categoría (categoría + esquema parseado).
 * @param slug Slug de categoría.
 * @returns Categoría y esquema.
 * @throws HTTPException 404 si no existe o está inactiva.
 */
/** Símbolo exportado `viewTemplate`. */
export const viewTemplate = async (slug: string): Promise<{ categoria: string; esquema: unknown }> => {
	const rows = await orm()
		.select({
			categoria: categories.slug,
			esquema: sql<string>`${templates.templateSchema}::TEXT`.as('esquema')
		})
		.from(templates)
		.innerJoin(categories, eq(categories.id, templates.categoryId))
		.where(and(eq(categories.slug, slug), eq(categories.active, true)))
		.limit(1);
	const r = rows[0];
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return { categoria: r.categoria, esquema: JSON.parse(r.esquema) };
}

// ---- reports (era services/reports.ts) ----

/**
 * Estados de reporte (pendiente|revisado|descartado).
 */
export const REPORT_STATES = REPORT_STATUS;
/**
 * Motivos de reporte (lista cerrada).
 */
export const REPORT_REASONS = REPORT_REASON;
/**
 * Objetos reportables (posta|perfil|grupo|mensaje).
 */
export const REPORT_OBJECTS = REPORT_OBJECT;

/**
 * Tipos de reporte re-exportados de backend/src/contracts.
 */
export type { ReportStatus, ReportReason, ReportObject };

/**
 * Dice si el valor es un estado de reporte válido.
 * @param e Valor crudo.
 * @returns True si es estado válido.
 */
/** Símbolo exportado `isReportState`. */
export const isReportState = (e: unknown): e is ReportStatus => {
	return typeof e === 'string' && (REPORT_STATES as readonly string[]).includes(e);
}

/**
 * Dice si el valor es un motivo de reporte válido.
 * @param e Valor crudo.
 * @returns True si es motivo válido.
 */
/** Símbolo exportado `isReportReason`. */
export const isReportReason = (e: unknown): e is ReportReason => {
	return typeof e === 'string' && (REPORT_REASONS as readonly string[]).includes(e);
}

/**
 * Dice si el valor es un objeto reportable válido.
 * @param e Valor crudo.
 * @returns True si es objeto válido.
 */
/** Símbolo exportado `isReportObject`. */
export const isReportObject = (e: unknown): e is ReportObject => {
	return typeof e === 'string' && (REPORT_OBJECTS as readonly string[]).includes(e);
}

// Motivo de la lista cerrada; fuera de lista es 400 con campo.
/**
 * Valida el motivo contra la lista cerrada.
 * @param raw Valor crudo.
 * @returns Motivo válido.
 * @throws HTTPException 400 si está fuera de lista.
 */
/** Símbolo exportado `validateNewReason`. */
export const validateNewReason = (raw: unknown): ReportReason => {
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!isReportReason(t))
		throw new HTTPException(400, {
			message: `Datos inválidos: motivo vale ${REPORT_REASONS.join(', ')}`
		});
	return t;
}

// Detalle opcional de hasta 200 caracteres; más largo es 400 con campo.
/**
 * Valida el detalle opcional del reporte (hasta 200 caracteres).
 * @param raw Valor crudo.
 * @returns Detalle o null si vacío.
 * @throws HTTPException 400 si excede el largo.
 */
/** Símbolo exportado `validateDetail`. */
export const validateDetail = (raw: unknown): string | null => {
	if (raw === undefined || raw === null || raw === '') return null;
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!t) return null;
	if (t.length > REPORT_LIMITS.detalle.max)
		throw new HTTPException(400, {
			message: 'Datos inválidos: detalle debe medir hasta 200 caracteres'
		});
	return t;
}

// Dueño de cada objeto para el anti-autorreporte: posta su autor, perfil
// el propio usuario, grupo su creador, mensaje su autor (aunque el objeto
// esté oculto preventivo/manual: los reportes siguen contando en la cola).
// Solo ausente de verdad es null (404 sin oráculo).
const reportOwnerOf = async (objectType: ReportObject, objectId: string): Promise<string | null> => {
	if (objectType === 'posta') {
		const f = await orm().select({ a: posts.authorId }).from(posts).where(eq(posts.id, objectId)).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'perfil') {
		const f = await orm().select({ a: users.id }).from(users).where(and(eq(users.id, objectId), eq(users.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'grupo') {
		const f = await orm().select({ a: groups.createdBy }).from(groups).where(and(eq(groups.id, objectId), eq(groups.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	const f = await orm().select({ a: postMessages.authorId }).from(postMessages).where(eq(postMessages.id, objectId)).limit(1);
	return f[0]?.a ?? null;
}

// Reporta idempotente en la tabla única: si ya reportó devuelve false (200),
// si no true (201). Lo propio es 400; objeto ausente es 404.
// MOD-02/D-15: tras insertar, si hay ≥3 reporteros distintos con cuenta de
// ≥7 días y el objeto es posta o mensaje visible, se oculta preventivo con
// el mismo mecanismo que ocultar manual (deleted/deleted_at) para que
// descartar lo levante igual.
/**
 * Reporta un objeto en la tabla única (idempotente: ya reportado → false).
 * @param reporterId Quien reporta.
 * @param objectType Tipo de objeto.
 * @param objectId Id del objeto.
 * @param motivo Motivo de lista cerrada.
 * @param detalle Detalle opcional.
 * @returns True si se creó, false si ya había reportado.
 * @throws HTTPException 400 si es lo propio; 404 si el objeto no existe.
 */
/** Símbolo exportado `reportObject`. */
export const reportObject = async (
	reporterId: string,
	objectType: ReportObject,
	objectId: string,
	motivo: ReportReason,
	detalle: string | null
): Promise<boolean> => {
	const dueno = await reportOwnerOf(objectType, objectId);
	if (!dueno) throw new HTTPException(404, { message: 'No encontrado' });
	if (dueno === reporterId)
		throw new HTTPException(400, { message: 'Datos inválidos: no podés reportObject lo propio' });
	const existe = await orm()
		.select({ id: reports.id })
		.from(reports)
		.where(and(eq(reports.objectType, objectType), eq(reports.objectId, objectId), eq(reports.reporterId, reporterId)))
		.limit(1);
	if (existe[0]) return false;
	const ins = await orm()
		.insert(reports)
		.values({ objectType: objectType, objectId: objectId, reporterId, reason: motivo, detail: detalle })
		.onConflictDoNothing()
		.returning({ id: reports.id });
	if (ins.length === 0) return false;
	// MOD-02/D-15: perfil y grupo no se ocultan automático, requieren
	// revisión manual; sus reportes quedan en la cola.
	if (objectType === 'perfil' || objectType === 'grupo') return true;
	const aged = await orm()
		.select({ n: sql<string>`COUNT(DISTINCT ${reports.reporterId})`.as('n') })
		.from(reports)
		.innerJoin(users, eq(users.id, reports.reporterId))
		.where(
			and(
				eq(reports.objectType, objectType),
				eq(reports.objectId, objectId),
				sql`${users.createdAt} <= now() - interval '7 days'`
			)
		);
	if (Number(aged[0]?.n ?? 0) >= 3) {
		// Mismo mecanismo que ocultar manual para que descartar lo levante.
		if (objectType === 'posta')
			await orm().update(posts).set({ deleted: true, deletedAt: sql`now()` }).where(and(eq(posts.id, objectId), eq(posts.deleted, false)));
		else
			await orm().update(postMessages).set({ deleted: true, deletedAt: sql`now()` }).where(and(eq(postMessages.id, objectId), eq(postMessages.deleted, false)));
	}
	return true;
}

// Lista paginada de reports de posts desde la tabla única (limit/offset ya
// acotados por paginacion(), base admin). Forma igual que antes + detalle.
// estado filtra por allowlist (pendiente|revisado|descartado); inválido es 400.
/**
 * Lista paginada de reportes de postas (filtro de estado por allowlist).
 * @param limit Cuántas traer.
 * @param offset Desde dónde.
 * @param estado Estado opcional.
 * @returns Filas y total.
 * @throws HTTPException 400 si el estado es inválido.
 */
/** Símbolo exportado `listReportRows`. */
export const listReportRows = async (
	limit: number,
	offset: number,
	estado?: string
): Promise<{ rows: Record<string, unknown>[]; total: string }> => {
	const e = (estado ?? '').trim();
	if (e && !isReportState(e))
		throw new HTTPException(400, {
			message: `Datos inválidos: estado vale ${REPORT_STATES.join(', ')}`
		});
	const conds = [eq(reports.objectType, 'posta')];
	if (e) conds.push(eq(reports.status, e as ReportStatus));
	const rows = await orm()
		.select({
			id: reports.id,
			posta_id: reports.objectId,
			posta_titulo: posts.title,
			reporter_id: reports.reporterId,
			reporter_username: users.username,
			motivo: reports.reason,
			detalle: reports.detail,
			estado: reports.status,
			created_at: reports.createdAt
		})
		.from(reports)
		.innerJoin(posts, eq(posts.id, reports.objectId))
		.innerJoin(users, eq(users.id, reports.reporterId))
		.where(and(...conds))
		.orderBy(desc(reports.createdAt))
		.limit(limit)
		.offset(offset);
	const count = await orm().select({ total: sql<string>`COUNT(*)`.as('total') }).from(reports).where(and(...conds));
	return { rows: rows as Record<string, unknown>[], total: String(count[0]?.total ?? '0') };
}

// Fila de reporte por id; ausente es 404. Lo usa PATCH /admin/reports/:id
// (MOD-03) para resolver el objeto antes de delegar en actuar().
/**
 * Fila de reporte por id (tipo y objeto).
 * @param id Reporte.
 * @returns Tipo de objeto y su id.
 * @throws HTTPException 404 si no existe.
 */
/** Símbolo exportado `reportById`. */
export const reportById = async (id: string): Promise<{ objectType: ReportObject; objectId: string }> => {
	const rows = await orm()
		.select({ objectType: reports.objectType, objectId: reports.objectId })
		.from(reports)
		.where(eq(reports.id, id))
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return rows[0] as { objectType: ReportObject; objectId: string };
}

// Cambia el estado con allowlist; estado fuera de lista es 400, id ausente es 404.
/**
 * Cambia el estado de un reporte (allowlist).
 * @param id Reporte.
 * @param estadoRaw Estado crudo.
 * @returns Fila actualizada.
 * @throws HTTPException 400 si el estado es inválido; 404 si no existe.
 */
/** Símbolo exportado `changeReportStatus`. */
export const changeReportStatus = async (
	id: string,
	estadoRaw: string
): Promise<Record<string, unknown>> => {
	const estado = String(estadoRaw ?? '').trim();
	if (!isReportState(estado))
		throw new HTTPException(400, {
			message: `Datos inválidos: estado vale ${REPORT_STATES.join(', ')}`
		});
	const devueltas = await orm()
		.update(reports)
		.set({ status: estado })
		.where(eq(reports.id, id))
		.returning({ id: reports.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const rows = await orm()
		.select({
			id: reports.id,
			posta_id: reports.objectId,
			reporter_id: reports.reporterId,
			motivo: reports.reason,
			detalle: reports.detail,
			estado: reports.status,
			created_at: reports.createdAt
		})
		.from(reports)
		.where(eq(reports.id, id))
		.limit(1);
	return rows[0] as Record<string, unknown>;
}

// ---- vistas (era services/vistas.ts) ----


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

/**
 * IDs de categoría con interacción del usuario (agregado).
 * @param userId El usuario; @returns el conjunto de categorías.
 */
export const categoriesOfInteractions = async (userId: string): Promise<Set<string>> => {
	const mias = await orm()
		.select({ categoriaId: posts.categoryId })
		.from(postInteractions)
		.innerJoin(posts, eq(posts.id, postInteractions.postId))
		.where(eq(postInteractions.userId, userId))
		.limit(500);
	return new Set(mias.map((m) => m.categoriaId));
};

/**
 * Categorías vivas por autora (agregado, no listado).
 * @param authorIds Las autoras; @returns mapa autora → categorías.
 */
export const categoriesByAuthors = async (authorIds: string[]): Promise<Map<string, Set<string>>> => {
	const out = new Map<string, Set<string>>();
	if (authorIds.length === 0) return out;
	const autoras = await orm()
		.select({ authorId: posts.authorId, categoriaId: posts.categoryId })
		.from(posts)
		.where(and(eq(posts.deleted, false), sql`${posts.authorId} IN (${sql.join(authorIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.limit(1000);
	for (const f of autoras) {
		const s = out.get(f.authorId) ?? new Set<string>();
		s.add(f.categoriaId);
		out.set(f.authorId, s);
	}
	return out;
};
