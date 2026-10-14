// TYPE: Functional
// ROLE: Filtros, busqueda y vista del feed.
import { blockedBetween, blockedWith, mutedIds } from '../../../api/modules/social/index.ts';
import { isCanal } from '../../../contracts/canales.ts';
import { orm } from '../../../db.ts';
import { userAttributes, users } from '../../../schema/auth.ts';
import { groups } from '../../../schema/groups.ts';
import { postOcultos, posts } from '../../../schema/posts.ts';
import { postInteractions } from '../../../schema/social.ts';
import { limit } from '../../middleware/limits.ts';
import { canSee, type Viewer, visibleTo } from '../../visibility.ts';
import { viewerOf } from './base.ts';
import { baseFeedRows, feedExtras, itemsMap, itemsOf, normalizeRowExport, postDetailById, postJson, type PostRow, vigente } from './feed-rows.ts';
import { myAttendances } from './asistencia.ts';
import { countConfirmed } from './asistencia.ts';
import { SAVED_TYPE, mineReacts, mineResponds, reactCounts, respondCounts, savedSetOf } from './reactions.ts';
import { enrichSocial, homeOf, recordView } from './seen.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

/** Símbolo exportado `numFiltro`. */
export const numFiltro = (raw: string | undefined): number | null => {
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
/** Símbolo exportado `contentTypes`. */
export const contentTypes = (q: Record<string, string | undefined>): string[] | null => {
	const wanted = (q['con'] ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
	if (q['foto'] != null && !wanted.includes('fotos')) wanted.push('fotos');
	const types = [...new Set(wanted.map((p) => CONTENT_TYPES[p]).filter(Boolean) as string[])];
	return types.length > 0 ? types : null;
};

const RejectedZone = v.optional(
	v.pipe(v.unknown(), v.check((x) => x === undefined, 'zona: campo desconocido: zona'))
);

/** Símbolo exportado `BoardQuery`. */
export const BoardQuery = v.object({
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
// ── Búsqueda y paginación del feed. ──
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
	// En eventos el rango filtra por cuándo ES el evento, no por cuándo se publicó.
	const onlyEvents = (f.canales ?? []).filter(isCanal).length === 1 && f.canales?.includes('eventos');
	const dateCol = onlyEvents ? posts.eventDate : posts.createdAt;
	if (f.desde) {
		const d = new Date(f.desde);
		if (!Number.isNaN(d.getTime())) conds.push(gte(dateCol, d));
	}
	if (f.hasta) {
		const d = new Date(f.hasta);
		// Fecha sola = todo ese día: se lleva al último milisegundo (si no,
		// hasta=hoy excluiría lo de hoy después de las 00:00).
		if (!Number.isNaN(d.getTime())) {
			if (/^\d{4}-\d{2}-\d{2}$/.test(f.hasta.trim())) d.setUTCHours(23, 59, 59, 999);
			conds.push(lte(dateCol, d));
		}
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
	// Filas y total en paralelo: el COUNT espeja los joins de la principal
	// pero corre concurrente en vez de secuencial (misma conexión no: el
	// pool presta otra; el muro pasa de suma a máximo de ambas).
	const rowsP = q
		.where(and(...condsFinal)!)
		.orderBy(ordenSql)
		.limit(limit)
		.offset(offset);
	// Total con los mismos filtros (joins espejo de la consulta principal).
	const countP = f.guardadasPor
		? orm()
				.select({ total: sql<string>`COUNT(*)`.as('total') })
				.from(posts)
				.innerJoin(
					postInteractions,
					and(eq(postInteractions.postId, posts.id), eq(postInteractions.type, SAVED_TYPE))
				)
				.innerJoin(users, eq(users.id, posts.authorId))
				.leftJoin(groups, eq(groups.id, posts.groupId))
				.where(and(...condsFinal)!)
		: tieneFiltroAtributo
			? orm()
					.select({ total: sql<string>`COUNT(*)`.as('total') })
					.from(posts)
					.innerJoin(users, eq(users.id, posts.authorId))
					.leftJoin(groups, eq(groups.id, posts.groupId))
					.where(and(...condsFinal)!)
			: orm()
					.select({ total: sql<string>`COUNT(*)`.as('total') })
					.from(posts)
					.innerJoin(users, eq(users.id, posts.authorId))
					.leftJoin(groups, eq(groups.id, posts.groupId))
					.where(and(...conds)!);
	const [rows, counted] = await Promise.all([rowsP, countP]);
	const total = String(counted[0]?.total ?? '0');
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
	const [counts, mine, homeVal, guardadas, reactionCounts, reactionMine, miAsistencia, nAsistentes] = await Promise.all([
		respondCounts([id]),
		vid ? mineResponds(vid, [id]) : Promise.resolve({} as Record<string, string[]>),
		homeOf([r.author_id]),
		vid ? savedSetOf(vid, [id]) : Promise.resolve(new Set<string>()),
		reactCounts([id]),
		vid ? mineReacts(vid, [id]) : Promise.resolve({} as Record<string, string[]>),
		vid ? myAttendances(vid, [id]) : Promise.resolve({} as Record<string, string>),
		vid && vid === (r as unknown as Record<string, string>).author_id ? countConfirmed(id) : Promise.resolve(null)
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
		mi_asistencia: vid ? (miAsistencia[id] ?? null) : null,
		n_asistentes: nAsistentes,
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
