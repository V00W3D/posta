// TYPE: Functional
// ROLE: Feed reads.
// RESPONSIBILITY: PostRow projection, search, detail, pagination and categories.
// Split from api/modules/posts (ex common.ts).


import { log } from '../../../api/telemetry.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, like, lt, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { createHmac } from 'node:crypto';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { PhotoUrlSchema, CURRENCIES, POST_LIMITS, MESSAGE_LIMITS, fieldError, REPORT_STATUS, REPORT_REASON, REPORT_OBJECT, REPORT_LIMITS, RESPONSE_TYPES, isResponseType, isCategoryVerb, isResponseAmount, type ResponseType, type ReportStatus, type ReportReason, type ReportObject } from '../../../contracts/index.ts';
import { categories, groups, messageReactions, postVeredictos, templates, postInteractions, postItems, postMessages, postViews, posts, reports, roles, userAttributes, users, type InteractionType } from '../../../schema.ts';
import { validateBody, editWithDeadline, deleteOwn } from '../../../api/modules/social/index.ts';
import { SAVED_TYPE, enrichSocial, homeOf, mineReacts, mineResponds, reactCounts, respondCounts, savedSetOf } from './interactions.ts';
import type { Doc } from '../../../contracts/doc.ts';
import { viewerOf } from './guards.ts';
import { recordView } from './interactions.ts';
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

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
	doc: Doc;
	tag: string | null;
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
	verdict_kind: string | null;
	verdict_winner: string | null;
	verdict_percent: number | null;
	verdict_votes: number | null;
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
		doc: posts.doc,
		tag: posts.tag,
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
		verdict_kind: postVeredictos.kind,
		verdict_winner: postVeredictos.winner,
		verdict_percent: postVeredictos.percent,
		verdict_votes: postVeredictos.votes,
	};
}

const baseFeedQuery = () => {
	return orm()
		.select(feedColumns())
		.from(posts)
		.innerJoin(users, eq(users.id, posts.authorId))
		.innerJoin(categories, eq(categories.id, posts.categoryId))
		.leftJoin(groups, eq(groups.id, posts.groupId))
		.leftJoin(postVeredictos, eq(postVeredictos.postId, posts.id));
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
		doc: r.doc,
		tag: r.tag,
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
		verdict_kind: r.verdict_kind ?? null,
		verdict_winner: r.verdict_winner ?? null,
		verdict_percent: r.verdict_percent ?? null,
		verdict_votes: r.verdict_votes ?? null,
		items
	};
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
	/** Filtra por slugs de categoría. */
	categorias?: string[];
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
	if (f.categorias?.length) conds.push(sql`${categories.slug} IN (${sql.join(f.categorias.map((c) => sql`${c}`), sql`, `)})`);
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
				ilike(sql`${posts.doc}::TEXT`, q),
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
		grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico',
		postId: id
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
	// Solo el autor ve a quién excluyó (edición de la personalizada).
	let ocultos: string[] = [];
	if (vid && vid === (r as unknown as Record<string, string>).author_id) {
		const { postOcultos, users } = await import('../../../schema.ts');
		const rows = await orm()
			.select({ username: users.username })
			.from(postOcultos)
			.innerJoin(users, eq(users.id, postOcultos.userId))
			.where(eq(postOcultos.postId, id));
		ocultos = rows.map((x) => x.username);
	}
	return {
		...postJson({ ...r, vistas }, await itemsOf(id)),
		ocultos,
		adhesiones: counts[id] ?? {},
		mis_adhesiones: vid ? (mine[id] ?? []) : [],
		reacciones: reactionCounts[id] ?? {},
		my_reactions: vid ? (reactionMine[id] ?? []) : [],
		guardada: vid ? guardadas.has(id) : false,
		author_vive_en: homeVal[r.author_id] ?? null
	};
}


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

