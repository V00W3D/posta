// TYPE: Functional
// ROLE: Lectura pública: feed, detalle, catálogo y tarjetas para compartir.
// RESPONSIBILITY: Filas del feed, búsqueda, lista, detalle, canales, plantillas y OG.
// DEFINES: ver marcadores por bloque.
import { blockedBetween, blockedWith, mutedIds } from '../../../api/modules/social/index.ts';
import { CANALES, CANAL_LABELS, isCanal } from '../../../contracts/canales.ts';
import { Doc, extractText, imageUrls } from '../../../contracts/doc.ts';
import { SEARCH_LIMITS } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { userAttributes, users } from '../../../schema/auth.ts';
import { groups } from '../../../schema/groups.ts';
import { postVeredictos } from '../../../schema/moderation.ts';
import { postItems, postMessages, postOcultos, posts } from '../../../schema/posts.ts';
import { postInteractions } from '../../../schema/social.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, ipOf, optionalUser, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { canSee, isPublicPost, type Viewer, visibleTo } from '../../visibility.ts';
import { viewerOf } from './base.ts';

/** Número de filtro (?precio_min=100): NaN/negativo es "sin filtro". */
const numFiltro = (raw: string | undefined): number | null => {
	const t = (raw ?? '').trim().replace(',', '.');
	if (!t) return null;
	const n = Number(t);
	return Number.isFinite(n) && n >= 0 ? n : null;
};

/** Etiqueta de filtro (?con=) → tipo de bloque del doc. */
const CONTENT_TYPES: Record<string, string> = {
	fotos: 'image',
	videos: 'video',
	audio: 'audio',
	encuestas: 'poll'
};

/** Lista de tipos de bloque pedidos (?con=fotos,videos + legado foto=1). */
const contentTypes = (q: Record<string, string | undefined>): string[] | null => {
	const wanted = (q['con'] ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
	if (q['foto'] != null && !wanted.includes('fotos')) wanted.push('fotos');
	const types = [...new Set(wanted.map((p) => CONTENT_TYPES[p]).filter(Boolean) as string[])];
	return types.length > 0 ? types : null;
};

const RejectedZone = v.optional(
	v.pipe(v.unknown(), v.check((x) => x === undefined, 'zona: campo desconocido: zona'))
);

const BoardQuery = v.object({
	q: v.optional(v.string()),
	canal: v.optional(v.string()),
	canales: v.optional(v.string()),
	autor: v.optional(v.string()),
	grupo: v.optional(v.string()),
	desde: v.optional(v.string()),
	hasta: v.optional(v.string()),
	atributo_clave: v.optional(v.string()),
	atributo_valor: v.optional(v.string()),
	operacion: v.optional(v.string()),
	lugar: v.optional(v.string()),
	foto: v.optional(v.picklist(['1', 'true', 'si', 'sí'])),
	con: v.optional(v.string()),
	precio_min: v.optional(v.string()),
	precio_max: v.optional(v.string()),
	origen: v.optional(v.picklist(['siguiendo'])),
	zone: RejectedZone,
	zona: RejectedZone
});
import { SAVED_TYPE, mineReacts, mineResponds, reactCounts, respondCounts, savedSetOf } from './reactions.ts';
import { enrichSocial, homeOf, recordView } from './seen.ts';
import { viewTemplate } from './base.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── feed-rows.ts:  Filas del feed (proyección PostRow). ──
/**
 * Columnas del select de postas del feed.
 */
/**
 * Fila de posta del feed (proyección pública con autor, grupo y canal).
 */
export type PostRow = {
	id: string;
	author_id: string;
	author_username: string;
	author_tipo_cuenta: string;
	grupo_id: string | null;
	grupo_slug: string | null;
	grupo_name: string | null;
	canal: string;
	doc: Doc;
	tag: string | null;
	etiquetas: string[];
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
		canal: posts.canal,
		doc: posts.doc,
		tag: posts.tag,
		etiquetas: posts.tags,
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
		canal: (r as PostRow).canal,
		doc: r.doc,
		tag: r.tag,
		etiquetas: (r as PostRow).etiquetas ?? [],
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
		verdict_kind: r.verdict_kind ?? null,
		verdict_winner: r.verdict_winner ?? null,
		verdict_percent: r.verdict_percent ?? null,
		verdict_votes: r.verdict_votes ?? null,
		items
	};
}


/** Items de una posta ordenados por posición, con data parseada. */
export const itemsOf = async (postId: string): Promise<Record<string, unknown>[]> =>
	(await itemsMap([postId]))[postId] ?? [];

/** Items de varias postas en una sola query, agrupados por id. */
export const itemsMap = async (ids: string[]): Promise<Record<string, Record<string, unknown>[]>> => {
	const out: Record<string, Record<string, unknown>[]> = {};
	for (const id of ids) out[id] = [];
	if (!ids.length) return out;
	const rows = await orm()
		.select({
			postId: postItems.postId,
			kind: postItems.kind,
			label: postItems.label,
			data: sql<string>`${postItems.data}::TEXT`.as('data'),
			position: postItems.position
		})
		.from(postItems)
		.where(inArray(postItems.postId, ids))
		.orderBy(asc(postItems.position));
	for (const it of rows)
		(out[it.postId] ??= []).push({ kind: it.kind, label: it.label, data: JSON.parse(it.data) });
	return out;
};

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
 * Filtros de búsqueda de postas (texto, canales, autor, grupo, fechas, atributo, orden, origen).
 */

// ── feed-search.ts:  Búsqueda y paginación del feed. ──
/** Filtros de búsqueda del feed. */
export type PostFilters = {
	text?: string | null;
	/** Filtra por canales. */
	canales?: string[];
	autor?: string | null;
	grupo?: string | null;
	desde?: string | null;
	hasta?: string | null;
	atributoKey?: string | null;
	atributoValor?: string | null;
	/** Solo posts con al menos una foto en el doc (legado: `foto=1`). */
	withPhoto?: boolean | null;
	/** Tipos de contenido exigidos (al menos un bloque de cada tipo pedido). */
	conTipos?: string[] | null;
	/** Precio mínimo/máximo del ítem `precio` (canal mercado). */
	precioMin?: number | null;
	precioMax?: number | null;
	/** Operación de mercado (`compra|venta|permuta|servicio|trabajo`). */
	operacion?: string | null;
	/** Lugar del aviso o encuentro (atributo `lugar`, parcial). */
	lugar?: string | null;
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
	let rangoTs: SQL | undefined;
	if (filtros?.origen === 'siguiendo') {
		if (!visor) return { rows: [], total: '0' };
		const v = sql`${visor}::uuid`;
		conds.push(
			sql`(EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'sigue' AND "vinculos"."estado" = 'aceptado') OR ("postas"."grupo_id" IS NOT NULL AND EXISTS (SELECT 1 FROM "grupo_miembros" WHERE "grupo_miembros"."grupo_id" = "postas"."grupo_id" AND "grupo_miembros"."user_id" = ${v} AND "grupo_miembros"."estado" = 'activo')))`
		);
	}
	if (visor) {
		const [b, s] = await Promise.all([blockedWith(visor), mutedIds(visor)]);
		const excl = new Set([...b, ...s]);
		if (excl.size > 0) {
			const ids = [...excl].map((id) => sql`${id}::uuid`);
			conds.push(sql`${posts.authorId} NOT IN (${sql.join(ids, sql`, `)})`);
		}
	}
	const f = filtros ?? {};
	if (f.canales?.length) {
		const validos = f.canales.filter(isCanal);
		if (validos.length) conds.push(inArray(posts.canal, validos));
	}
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
	if (f.withPhoto) {
		conds.push(
			sql`EXISTS (SELECT 1 FROM jsonb_array_elements(${posts.doc}) AS b WHERE b->>'type' = 'image')`
		);
	}
	if (f.conTipos && f.conTipos.length > 0) {
		const tipos = sql.join(
			f.conTipos.map((t) => sql`${t}`),
			sql`, `
		);
		conds.push(
			sql`EXISTS (SELECT 1 FROM jsonb_array_elements(${posts.doc}) AS b WHERE b->>'type' IN (${tipos}))`
		);
	}
	if (f.precioMin != null || f.precioMax != null) {
		const rango = [
			sql`"posta_items"."posta_id" = "postas"."id"`,
			sql`"posta_items"."kind" = 'attribute'`,
			sql`"posta_items"."data"->>'key' = 'precio'`
		];
		if (f.precioMin != null)
			rango.push(
				sql`NULLIF(regexp_replace("posta_items"."data"->>'value', '[^0-9.]', '', 'g'), '')::numeric >= ${f.precioMin}`
			);
		if (f.precioMax != null)
			rango.push(
				sql`NULLIF(regexp_replace("posta_items"."data"->>'value', '[^0-9.]', '', 'g'), '')::numeric <= ${f.precioMax}`
			);
		conds.push(sql`EXISTS (SELECT 1 FROM "posta_items" WHERE ${sql.join(rango, sql` AND `)})`);
	}
	if (f.operacion?.trim()) {
		const op = f.operacion.trim().toLowerCase();
		conds.push(sql`EXISTS (SELECT 1 FROM "posta_items" WHERE "posta_items"."posta_id" = "postas"."id" AND "posta_items"."kind" = 'attribute' AND "posta_items"."data"->>'key' = 'operacion' AND lower("posta_items"."data"->>'value') = ${op})`);
	}
	if (f.lugar?.trim()) {
		const lug = `%${f.lugar.trim()}%`;
		conds.push(sql`(unaccent("postas"."lugar") ILIKE unaccent(${lug}) OR EXISTS (SELECT 1 FROM "posta_items" WHERE "posta_items"."posta_id" = "postas"."id" AND "posta_items"."kind" = 'attribute' AND "posta_items"."data"->>'key' IN ('lugar', 'pais', 'provincia') AND (unaccent("posta_items"."data"->>'value') ILIKE unaccent(${lug}) OR unaccent("posta_items"."data"->>'start') ILIKE unaccent(${lug}))))`);
	}
	if (f.text?.trim()) {
		const raw = f.text.trim().slice(0, 120);
		const like = `%${raw}%`;
		rangoTs = sql`plainto_tsquery('spanish', ${raw})`;
		conds.push(
			sql`(("postas"."busqueda" @@ ${rangoTs} OR "users"."busqueda" @@ ${rangoTs}) OR (${posts.doc}::TEXT ILIKE ${like} OR ${users.username} ILIKE ${like} OR ${users.bio} ILIKE ${like}))`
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
	const ordenSql = f.guardadasPor
		? sql`"posta_interacciones"."created_at" DESC`
		: rangoTs
			? sql`ts_rank("postas"."busqueda", ${rangoTs}) DESC, "postas"."created_at" DESC`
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
			.leftJoin(groups, eq(groups.id, posts.groupId))
			.where(and(...condsFinal)!);
		total = String(c[0]?.total ?? '0');
	} else if (tieneFiltroAtributo) {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(posts)
			.innerJoin(users, eq(users.id, posts.authorId))
			.leftJoin(groups, eq(groups.id, posts.groupId))
			.where(and(...condsFinal)!);
		total = String(c[0]?.total ?? '0');
	} else {
		const c = await orm()
			.select({ total: sql<string>`COUNT(*)`.as('total') })
			.from(posts)
			.innerJoin(users, eq(users.id, posts.authorId))
			.leftJoin(groups, eq(groups.id, posts.groupId))
			.where(and(...conds)!);
		total = String(c[0]?.total ?? '0');
	}
	const normalizadas = (rows as Record<string, unknown>[]).map((r) => normalizeRowExport(r));
	const ids = normalizadas.map((r) => (r as PostRow).id);
	const [extras, items, social, guardadasSet] = await Promise.all([
		feedExtras(ids),
		itemsMap(ids),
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
				...postJson(row, items[row.id] ?? []),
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


// Feed activo con paginado (limit/offset ya acotados por paginacion()).
/**
 * Feed activo paginado (delega en searchPosts).
 * @param limit Cuántas traer.
 * @param offset Desde dónde.
 * @param userId Visor o null.
 * @returns Filas y total.
 */

/**
 * Canales con interacción del usuario (agregado).
 * @param userId El usuario; @returns el conjunto de canales.
 */
export const canalesOfInteractions = async (userId: string): Promise<Set<string>> => {
	const mias = await orm()
		.select({ canal: posts.canal })
		.from(postInteractions)
		.innerJoin(posts, eq(posts.id, postInteractions.postId))
		.where(eq(postInteractions.userId, userId))
		.limit(500);
	return new Set(mias.map((m) => m.canal));
};

/**
 * Canales vivos por autora (agregado, no listado).
 * @param authorIds Las autoras; @returns mapa autora → canales.
 */
export const canalesByAuthors = async (authorIds: string[]): Promise<Map<string, Set<string>>> => {
	const out = new Map<string, Set<string>>();
	if (authorIds.length === 0) return out;
	const autoras = await orm()
		.select({ authorId: posts.authorId, canal: posts.canal })
		.from(posts)
		.where(and(eq(posts.deleted, false), sql`${posts.authorId} IN (${sql.join(authorIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.limit(1000);
	for (const f of autoras) {
		const s = out.get(f.authorId) ?? new Set<string>();
		s.add(f.canal);
		out.set(f.authorId, s);
	}
	return out;
};

// ── list-posts.ts:  Endpoint GET /posts (active board with offset pagination). ──
/**
 * The contract removes all doubt: public board, offset page from the
 * listing caps (def 100, max 200), answers the row array with
 * X-Total-Count/X-Has-More headers set by the function.
 */
/** Símbolo exportado `ListPostsContract`. */
export const ListPostsContract = {
	path: '/postas',
	method: 'GET',
	summary: 'List the active posta board with filters.',
	tags: ['posts'],
	guards: [],
	page: { kind: 'offset', def: 100, max: 200 },
	I: [{ from: 'query', schema: BoardQuery }],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'first board page',
			answers: [{ id: '0f3b2a1e-...' }],
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts.
 * Mount it with `app.route('/', listPosts)`.
 */
export const listPosts = defineEndpoint(ListPostsContract, async (ctx, c) => {
	// Optional caller: the board is public, the service personalizes when known.
	const page = ctx.page as OffsetPage;
	const q = ctx.query as Record<string, string | undefined>;
	const canales = `${q['canal'] ?? ''},${q['canales'] ?? ''}`.split(',').map((s) => s.trim()).filter((s) => isCanal(s) && s.length <= SEARCH_LIMITS.slugCategoria.max);
	const me = await optionalUser(c);
	const { rows, total } = await searchPosts(
		{
			text: q['q']?.trim() || null,
			canales,
			autor: q['autor']?.trim() || null,
			grupo: q['grupo']?.trim() || null,
			desde: q['desde']?.trim() || null,
			hasta: q['hasta']?.trim() || null,
			atributoKey: q['atributo_clave']?.trim() || null,
			atributoValor: q['atributo_valor']?.trim() || null,
			operacion: q['operacion']?.trim() || null,
			lugar: q['lugar']?.trim() || null,
			withPhoto: q['foto'] != null,
			conTipos: contentTypes(q),
			precioMin: numFiltro(q['precio_min']),
			precioMax: numFiltro(q['precio_max']),
			origen: (q['origen'] as 'siguiendo' | undefined) ?? null
		},
		me?.userId ?? null,
		page.limit,
		page.offset
	);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});

// ── get-post.ts:  Endpoint GET /posts/:id (public detail, 404 without oracle). ──
/**
 * The contract removes all doubt: public (no guards), uuid param (malformed
 * is 404 like missing, no oracle), answers the live detail even when solved.
 */
export const GetPostContract = {
	path: '/postas/:id',
	method: 'GET',
	summary: 'Show the live detail of a posta.',
	tags: ['posts'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'live detail',
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts/:id.
 * Mount it with `app.route('/', getPost)`.
 */
export const getPost = defineEndpoint(GetPostContract, async (ctx, c) => {
	// Public read with view counting: the service records the view by IP.
	const me = await optionalUser(c);
	const detail = await viewPost(String(ctx.params['id']), me?.userId ?? null, ipOf(c));
	if (!detail) throw new HTTPException(404, { message: 'No encontrado' });
	return detail;
});

// ── list-categories.ts:  Endpoint GET /canales (fixed channel catalog). ──
/** A single channel as returned by the GET. */
const CanalOutput = v.object({
	slug: v.string(),
	label_es: v.string()
});

/**
 * The contract removes all doubt: public (no guards at all), nothing enters
 * (empty I), answers a channel array, only 200 is possible.
 */
export const ListCanalesContract = {
	path: '/canales',
	method: 'GET',
	summary: 'List the fixed channel catalog.',
	tags: ['catalogs'],
	guards: [],
	I: [],
	O: v.array(CanalOutput),
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'catalog with the 6 channels',
			answers: [{ slug: 'mercado', label_es: 'Mercado' }],
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /canales.
 * Mount it with `app.route('/', listCanales)`.
 */
export const listCanales = defineEndpoint(ListCanalesContract, async () => {
	// Fixed catalog from the contract: no DB roundtrip.
	return CANALES.map((slug) => ({ slug, label_es: CANAL_LABELS[slug] }));
});

// ── get-template.ts:  Endpoint GET /plantillas/:canal (public catalog). ──
/**
 * The contract removes all doubt: public (no guards), answers the channel
 * template, cached in public for 5 minutes like the legacy handler did.
 */
export const GetTemplateContract = {
	path: '/canales/:canal/plantilla',
	method: 'GET',
	summary: 'Show the template of a channel.',
	tags: ['catalogs'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ canal: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.unknown(),
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'market template', answers: { canal: 'mercado' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /plantillas/:canal.
 * Mount it with `app.route('/', getTemplate)`.
 */
export const getTemplate = defineEndpoint(GetTemplateContract, async (ctx) => {
	return viewTemplate(String(ctx.params['canal']));
});

// ── link-preview.ts:  Endpoint GET /enlace/vista (unfurl mínimo para bloques link). ──
/** Contrato: vista previa de una URL (título, imagen, sitio). */
export const LinkPreviewContract = {
	path: '/enlaces/vista-previa',
	method: 'GET',
	summary: 'Unfurl a URL into a link card.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'query', schema: v.object({ url: v.pipe(v.string(), v.minLength(1), v.maxLength(2048)) }) }],
	O: v.looseObject({ url: v.string(), title: v.string(), image: v.string(), site: v.string(), description: v.string() }),
	outcomes: {
		200: 'Vista previa',
	},
	examples: [
		{
			title: 'preview a page',
			sends: { url: 'https://example.com/nota' },
			answers: { url: 'https://example.com/nota', title: 'Nota', image: '', site: 'example.com', description: '' },
		}
	]
} satisfies Contract;

/** Extrae el content de un tag meta (property/name) del HTML. */
const ogOf = (html: string, key: string): string => {
	const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i');
	const tag = re.exec(html)?.[0] ?? '';
	return /content=["']([^"']{1,280})["']/i.exec(tag)?.[1]?.trim() ?? '';
};

/** Lee hasta 1MB del cuerpo y lo decodifica (sin TextDecoder: RC-01). */
const readHead = async (res: Response): Promise<string> => {
	const reader = res.body?.getReader();
	if (!reader) return '';
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done || !value) break;
		chunks.push(value);
		size += value.length;
		if (size > 1_000_000) break;
	}
	void reader.cancel().catch(() => {});
	const total = new Uint8Array(size);
	let at = 0;
	for (const c of chunks) {
		total.set(c, at);
		at += c.length;
	}
	return Buffer.from(total).toString('utf8');
};

/**
 * Ready Hono app answering GET /enlace/vista.
 * Mount it with `app.route('/', linkPreview)`.
 */
export const linkPreview = defineEndpoint(LinkPreviewContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	let target: URL;
	try {
		target = new URL(String(ctx.query?.['url'] ?? ''));
	} catch {
		throw new HTTPException(400, { message: 'Datos inválidos: url: no es una URL válida' });
	}
	if (target.protocol !== 'http:' && target.protocol !== 'https:')
		throw new HTTPException(400, { message: 'Datos inválidos: url: solo http(s)' });
	const site = target.hostname.replace(/^www\./, '');
	let html = '';
	try {
		const res = await fetch(target, {
			signal: AbortSignal.timeout(8000),
			headers: { 'user-agent': 'posta-linkbot/1.0', accept: 'text/html' }
		});
		html = await readHead(res);
	} catch {
		html = '';
	}
	const pick = (v: string): string => v.slice(0, 280);
	const title = pick(ogOf(html, 'og:title') || /<title[^>]*>([^<]{1,280})<\/title>/i.exec(html)?.[1]?.trim() || site);
	let image = pick(ogOf(html, 'og:image') || ogOf(html, 'twitter:image'));
	const description = pick(ogOf(html, 'og:description') || ogOf(html, 'description'));
	if (image && !/^https?:\/\//i.test(image)) {
		try {
			image = new URL(image, target).toString();
		} catch {
			image = '';
		}
	}
	return { status: 200 as const, body: { url: target.toString(), title, image, site, description } };
});

// ── share-card.ts:  Endpoint GET /compartir/posts/:id (public Open Graph card). ──
/**
 * Escapes text for HTML attribute/content (the card mirrors author words).
 */
const esc = (s: string): string =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Minimal OG card: crawlers read the tags; a real browser jumps to the client
 * with the meta refresh. Always the same HTML (no preview variants).
 * Private, deleted, expired or missing shows the generic card with 404 and
 * never leaks the title. Never counts a view nor spreads: reads straight
 * without viewPost/recordView.
 */
const card = (
	url: string,
	destino: string,
	titulo: string,
	descripcion: string,
	photo: string | null,
	estado: 200 | 404
): { html: string; estado: 200 | 404 } => {
	const imagen = `<meta property="og:image" content="${esc(photo ?? `${new URL(url).origin}/social.svg`)}" />`;
	const html =
		'<!DOCTYPE html><html lang="es"><head><meta charset="utf-8" />' +
		`<titulo>${esc(titulo)}</titulo>` +
		`<meta property="og:title" content="${esc(titulo)}" />` +
		`<meta property="og:description" content="${esc(descripcion)}" />` +
		imagen +
		`<meta property="og:url" content="${esc(url)}" />` +
		'<meta property="og:type" content="article" />' +
		`<meta http-equiv="refresh" content="0;url=${esc(destino)}" />` +
		'</head><body>' +
		`<p><a href="${esc(destino)}">${esc(titulo)}</a></p>` +
		'<script>location.replace(document.querySelector("a").href);</script>' +
		'</body></html>';
	return { html, estado };
};

/**
 * The contract removes all doubt: public read, uuid param, HTML answers
 * (generic card with 404 when not public). The 60s/300s caches ride headers.
 */
export const ShareCardContract = {
	path: '/postas/:id/tarjeta',
	method: 'GET',
	summary: 'Public Open Graph card with redirect to the client.',
	tags: ['posts'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 200: 'OK' },
	examples: [{ title: 'tarjeta pública', answers: '(html con og:*)' }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /compartir/posts/:id.
 * Mount it with `app.route('/', shareCard)`.
 */
export const shareCard = defineEndpoint(ShareCardContract, async (ctx, c) => {
	const base = new URL(c.req.url);
	const id = String(ctx.params['id']);
	const url = `${base.origin}/compartir/postas/${id}`;
	const destino = `/postas/${id}`;
	const r = await postDetailById(id);
	// Only public posts show their title; restricted visibility answers the
	// generic card with 404, same as deleted/expired/missing.
	if (!r || !isPublicPost((r as { visibilidad?: string }).visibilidad)) {
		const t = card(url, destino, 'Posta', 'Esa publicación no existe o ya no está vigente.', null, 404);
		return { status: 404, html: t.html, headers: { 'Cache-Control': 'public, max-age=60' } };
	}
	const texto = extractText((r.doc ?? []) as Doc);
	const primero = texto.split('\n')[0] ?? 'Posta';
	const t = card(url, destino, primero.slice(0, 120), texto.slice(0, 200) || primero, (imageUrls((r.doc ?? []) as Doc)[0] ?? null), 200);
	return { status: 200, html: t.html, headers: { 'Cache-Control': 'public, max-age=300' } };
});
