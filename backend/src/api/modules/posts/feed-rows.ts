// TYPE: Functional
// ROLE: Filas del feed: proyeccion PostRow y extras.
import { Doc } from '../../../contracts/doc.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { groups } from '../../../schema/groups.ts';
import { postItems, postMessages, posts } from '../../../schema/posts.ts';
import { postInteractions } from '../../../schema/social.ts';
import { canSee, type Viewer } from '../../visibility.ts';
import { SAVED_TYPE } from './reactions.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';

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
	author_photo_url: string | null;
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
	modo_evento: string;
	fecha_evento: string | null;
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
		author_tipo_cuenta: users.tipoCuenta,
		author_photo_url: users.fotoUrl,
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
		modo_evento: posts.eventMode,
		fecha_evento: posts.eventDate,
		visibilidad: posts.visibility,
		autor_visibilidad: users.visibilidad,
		grupo_visibilidad: groups.visibility,
	};
}

const baseFeedQuery = () => {
	return orm()
		.select(feedColumns())
		.from(posts)
		.innerJoin(users, eq(users.id, posts.authorId))
		.leftJoin(groups, eq(groups.id, posts.groupId))
;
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
					: String(o['expires_at']),
		fecha_evento:
			o['fecha_evento'] == null
				? null
				: o['fecha_evento'] instanceof Date
					? (o['fecha_evento'] as Date).toISOString()
					: String(o['fecha_evento'])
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

/** Si el visor puede ver la posta: misma regla que el detalle, en un lugar. */
export const puedeVerPosta = async (id: string, visor: Viewer | string | null): Promise<boolean> => {
	const r = await postDetailById(id);
	if (!r) return false;
	return canSee(visor, {
		authorId: r.author_id,
		visibilidad: r.visibilidad ?? 'publica',
		grupoId: r.grupo_id ?? null,
		autorVisibilidad: r.autor_visibilidad ?? 'publico',
		grupoVisibilidad: r.grupo_visibilidad ?? 'publico',
		postId: id
	});
};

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
		author_photo_url: (r as PostRow).author_photo_url ?? null,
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
		modo_evento: (r as PostRow).modo_evento ?? 'publico',
		fecha_evento: (r as PostRow).fecha_evento ?? null,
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
			postId: postItems.postaId,
			kind: postItems.kind,
			label: postItems.label,
			data: sql<string>`${postItems.data}::TEXT`.as('data'),
			position: postItems.position
		})
		.from(postItems)
		.where(inArray(postItems.postaId, ids))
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
		.select({ postId: postMessages.contextoId, total: sql<string>`COUNT(*)`.as('total') })
		.from(postMessages)
		.where(inArray(postMessages.contextoId, ids))
		.groupBy(postMessages.contextoId);
	for (const c of counts) out[c.postId]!.n_mensajes = Number(c.total);
	const msgs = await orm()
		.select({
			postId: postMessages.contextoId,
			cuerpo: postMessages.cuerpo,
			createdAt: postMessages.createdAt,
			authorUsername: users.username
		})
		.from(postMessages)
		.innerJoin(users, eq(users.id, postMessages.authorId))
		.where(inArray(postMessages.contextoId, ids))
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
