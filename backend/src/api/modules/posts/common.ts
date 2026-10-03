// TYPE: Functional
// ROLE: Lógica compartida de posts (feed, alta, adhesiones, mensajes, reports, zona).
// RESPONSIBILITY: Hogar único de lo que era modules/posts: consultas Drizzle y reglas sin HTTP.
// MAIN OPERATION: Ninguna propia; los endpoints de api/modules/posts y mundo/admin la usan.

import { log } from '../../../api/telemetry.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNotNull, isNull, like, lt, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { createHmac } from 'node:crypto';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { LatSchema, LngSchema, PhotoUrlSchema, CURRENCIES, POST_LIMITS, MESSAGE_LIMITS, fieldError, REPORT_STATUS, REPORT_REASON, REPORT_OBJECT, REPORT_LIMITS, ADHESION_TYPES, VERBS_BY_CATEGORY, VERB_LABELS, isAdhesionType, isCategoryVerb, verbsOf, isAdhesionAmount, type AdhesionType, type ReportStatus, type ReportReason, type ReportObject } from 'posta-shared';
import { categories, groups, templates, postInteractions, postItems, postMessages, postReports, postViews, posts, reports, roles, userAttributes, users, zones, type InteractionType } from '../../../schema.ts';
import { validateBody, editWithDeadline, deleteOwn } from '../social/common.ts';
export { ADHESION_TYPES, VERBS_BY_CATEGORY, VERB_LABELS, isAdhesionType, isCategoryVerb, verbsOf, isAdhesionAmount } from 'posta-shared';
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

// ---- estilo (era services/estilo.ts) ----


// Normaliza el papelito con defaults; fuera de lista es 400.
export const normalizeStyle = (v: unknown): Record<string, unknown> => {
	const mala = (c: string): HTTPException =>
		new HTTPException(400, { message: 'Datos inválidos: ' + `estilo.${c} inválido` });
	const o = (v !== null && typeof v === 'object' ? v : {}) as Record<string, unknown>;
	const get = (k: string): string | undefined =>
		typeof o[k] === 'string' ? (o[k] as string) : undefined;
	const borde = get('borde') ?? 'recto';
	if (!['recto', 'spikes', 'waves', 'torn'].includes(borde))
		throw mala('borde: vale recto, spikes, waves o torn');
	const intensidad = typeof o['intensidad'] === 'number' ? (o['intensidad'] as number) : 1;
	if (![1, 2, 3].includes(intensidad)) throw mala('intensidad: vale 1, 2 o 3');
	const textura = get('textura') ?? 'papel';
	if (!['papel', 'kraft', 'cuadriculado'].includes(textura))
		throw mala('textura: vale papel, kraft o cuadriculado');
	const fuente = get('fuente') ?? 'texto';
	if (!['display', 'texto', 'mono'].includes(fuente))
		throw mala('fuente: vale display, texto o mono');
	const tinta = get('tinta') ?? 'auto';
	if (!['auto', 'marfil', 'arena', 'celeste', 'menta', 'rosa', 'lila'].includes(tinta)) {
		throw mala('tinta: vale auto, marfil, arena, celeste, menta, rosa o lila');
	}
	return { borde, intensidad, textura, fuente, tinta };
}

// ---- zona (era services/zona.ts + contracts/zona.ts) ----

// PENDIENTE POST-05 (decisión del dueño): pasar a PostGIS si el catálogo de
// zonas crece; hoy es ray-casting en memoria sin excepción ante polígono malformado.

export type Boundary = Array<[number, number]>;

/** Ray-casting: true si el punto cae dentro del anillo. Malformado = false, sin excepciones. */
export const containsPoint = (boundary: unknown, lat: number, lng: number): boolean => {
	if (!Array.isArray(boundary)) return false;
	const anillo: Array<[number, number]> = [];
	for (const p of boundary) {
		if (!Array.isArray(p) || p.length < 2 || typeof p[0] !== 'number' || typeof p[1] !== 'number')
			continue;
		anillo.push([p[0], p[1]]);
	}
	if (anillo.length < 3) return false;
	let dentro = false;
	let j = anillo.length - 1;
	for (let i = 0; i < anillo.length; i++) {
		const [yi, xi] = anillo[i]!;
		const [yj, xj] = anillo[j]!;
		if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
		j = i;
	}
	return dentro;
}

/** Regla del alta: zona escrita se respeta; si no, se auto-resuelve por punto. */
export const decideZone = (
	declarada: string | null | undefined,
	lat: number | null | undefined,
	lng: number | null | undefined,
	boundaries: Array<{ name: string; boundary: unknown }>
): string | null => {
	if (declarada) return declarada;
	if (lat == null || lng == null) return null;
	return boundaries.find((b) => containsPoint(b.boundary, lat, lng))?.name ?? null;
}

export const listZoneRows = async (): Promise<Record<string, unknown>[]> => {
	return orm()
		.select({ code: zones.code, name: zones.name, country: zones.country })
		.from(zones)
		.orderBy(asc(zones.code));
}

export type VerifiedZone = {
	dentro: boolean;
	zona: string | null;
	code: string | null;
	country: string | null;
}

// Verifica un punto contra los polígonos publicados.
export const checkZonePoint = async (lat: number, lng: number): Promise<VerifiedZone> => {
	const bounds = await orm()
		.select({
			name: zones.name,
			code: zones.code,
			country: zones.country,
			boundary: sql<string>`${zones.boundary}::TEXT`.as('boundary')
		})
		.from(zones)
		.where(isNotNull(zones.boundary));
	for (const b of bounds) {
		let poly: unknown = null;
		try {
			poly = JSON.parse(b.boundary);
			// La semilla guardó el anillo con doble codificación (string dentro
			// de jsonb): si sale string, se parsea una vez más. Malformado = skip.
			if (typeof poly === 'string') poly = JSON.parse(poly);
		} catch {
			continue;
		}
		if (containsPoint(poly, lat, lng)) {
			return { dentro: true, zona: b.name, code: b.code, country: b.country };
		}
	}
	return { dentro: false, zona: null, code: null, country: null };
}

// Contrato de zona: punto a verificar (era contracts/zona.ts).
const zoneRange = (min: number, max: number, msg: string) => v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));
export const ZoneQuery = v.object({ lat: zoneRange(-90, 90, 'lat fuera de rango'), lng: zoneRange(-180, 180, 'lng fuera de rango') });

// ---- interacciones (era services/interacciones.ts) ----



// Propósito: un solo vocabulario para guardar/adherir/reaccionar; el tipo
// distingue la intención y el único (posta, usuario, tipo) la idempotencia.
// Si falla, la fila no existe y el conteo no la incluye.
export const SAVED_TYPE = 'guardado' as const;

export const savedType = (): InteractionType => {
	return SAVED_TYPE;
}

export const respondType = (type: AdhesionType): InteractionType => {
	return `adhesion:${ type}`;
}

export const reactionType = (type: string): InteractionType => {
	return `reaccion:${ type}`;
}

// monto solo tiene sentido con ofrecer: en otro tipo se ignora (queda NULL).
const amountFor = (tipo: InteractionType, monto: unknown): string | null => {
	if (tipo !== 'adhesion:ofrecer' || monto === undefined || monto === null) return null;
	const s = String(monto).trim();
	if (!s) return null;
	if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
	if (Number(s) <= 0) return null;
	return s;
}

// Interactúa idempotente: si ya está devuelve false, si no true.
// No tira ante reintentos: el único (posta, usuario, tipo) lo garantiza.
export const interact = async (
	postaId: string,
	userId: string,
	type: InteractionType,
	monto?: unknown
): Promise<boolean> => {
	const existe = await orm()
		.select({ id: postInteractions.id })
		.from(postInteractions)
		.where(
			and(
				eq(postInteractions.postId, postaId),
				eq(postInteractions.userId, userId),
				eq(postInteractions.type, type)
			)
		)
		.limit(1);
	if (existe[0]) return false;
	await orm()
		.insert(postInteractions)
		.values({ postId: postaId, userId, type, amount: amountFor(type, monto) } as never)
		.onConflictDoNothing();
	return true;
}

// Desinteractúa idempotente: siempre resuelve aunque no existiera.
export const uninteract = async (
	postaId: string,
	userId: string,
	type: InteractionType
): Promise<void> => {
	await orm()
		.delete(postInteractions)
		.where(
			and(
				eq(postInteractions.postId, postaId),
				eq(postInteractions.userId, userId),
				eq(postInteractions.type, type)
			)
		);
}

// Conteos por lote: {postaId: { tipo: count}} (un solo GROUP BY, sin N+1).
export const countsOf = async (ids: string[]): Promise<Record<string, Record<string, number>>> => {
	const out: Record<string, Record<string, number>> = {};
	for (const id of ids) out[id] = {};
	if (!ids.length) return out;
	const filas = await orm()
		.select({
			postaId: postInteractions.postId,
			type: postInteractions.type,
			total: sql<string>`COUNT(*)`.as('total')
		})
		.from(postInteractions)
		.where(inArray(postInteractions.postId, ids))
		.groupBy(postInteractions.postId, postInteractions.type);
	for (const f of filas) out[f.postaId]![f.type] = Number(f.total);
	return out;
}

// Tipos propios por lote: {postaId: [tipos]} (una sola query, sin N+1).
export const mineOf = async (
	userId: string,
	ids: string[]
): Promise<Record<string, string[]>> => {
	const out: Record<string, string[]> = {};
	for (const id of ids) out[id] = [];
	if (!ids.length) return out;
	const filas = await orm()
		.select({ postaId: postInteractions.postId, tipo: postInteractions.type })
		.from(postInteractions)
		.where(and(eq(postInteractions.userId, userId), inArray(postInteractions.postId, ids)));
	for (const f of filas) out[f.postaId]!.push(f.tipo);
	return out;
}

// Postas guardadas por lote: {postaId: true} (una sola query, sin N+1).
export const savedSetOf = async (
	userId: string,
	ids: string[]
): Promise<Set<string>> => {
	if (!userId || !ids.length) return new Set();
	const filas = await orm()
		.select({ postaId: postInteractions.postId })
		.from(postInteractions)
		.where(
			and(
				eq(postInteractions.userId, userId),
				eq(postInteractions.type, SAVED_TYPE),
				inArray(postInteractions.postId, ids)
			)
		);
	return new Set(filas.map((f) => f.postaId));
}

// ---- adhesiones (era services/adhesiones.ts; conteos/mías pelados llevan sufijo para no chocar con interacciones) ----


// Fuente única: la tabla categoría→verbos vive en posta-shared y se re-exporta.


// Adhiere idempotente: si ya está devuelve false (200), si no true (201).
export const respond = async (
	userId: string,
	postaId: string,
	type: AdhesionType,
	monto?: unknown
): Promise<boolean> => {
	return interact(postaId, userId, respondType(type), monto);
}

// Quita idempotente: siempre 204 aunque no existiera.
export const unrespond = async (
	userId: string,
	postaId: string,
	type: string
): Promise<void> => {
	await uninteract(postaId, userId, respondType(type as AdhesionType));
}

// Conteos por lote: {postaId: { tipo: count}} con tipos pelados (sin prefijo),
// solo adhesiones (un solo GROUP BY, sin N+1).
export const respondCounts = async (ids: string[]): Promise<Record<string, Record<string, number>>> => {
	const crudos = await countsOf(ids);
	const out: Record<string, Record<string, number>> = {};
	for (const id of ids) out[id] = {};
	for (const [id, mapa] of Object.entries(crudos)) {
		for (const [tipo, total] of Object.entries(mapa)) {
			if (tipo.startsWith('adhesion:')) out[id]![tipo.slice('adhesion:'.length)] = total;
		}
	}
	return out;
}

// Tipos propios por lote: {postaId: [tipos]} pelados (una sola query, sin N+1).
export const mineResponds = async (
	userId: string,
	ids: string[]
): Promise<Record<string, string[]>> => {
	const crudos = await mineOf(userId, ids);
	const out: Record<string, string[]> = {};
	for (const id of ids) out[id] = [];
	for (const [id, tipos] of Object.entries(crudos)) {
		out[id] = tipos
			.filter((t) => t.startsWith('adhesion:'))
			.map((t) => t.slice('adhesion:'.length));
	}
	return out;
}

// vive_en visible por lote: {authorId: valor|null} (una sola query, sin N+1).
export const homeOf = async (ids: string[]): Promise<Record<string, string | null>> => {
	const out: Record<string, string | null> = {};
	for (const id of ids) out[id] = null;
	if (!ids.length) return out;
	const filas = await orm()
		.select({ userId: userAttributes.userId, valor: userAttributes.value })
		.from(userAttributes)
		.where(
			and(
				inArray(userAttributes.userId, ids),
				eq(userAttributes.key, 'vive_en'),
				eq(userAttributes.visible, true)
			)
		);
	for (const f of filas) out[f.userId] = f.valor;
	return out;
}

// Enriquece filas del feed con adhesiones, mías y vive_en (todo por lote, sin N+1).
export const enrichSocial = async (
	filas: Array<{ id: string; author_id: string }>,
	userId: string | null
): Promise<Record<string, Record<string, unknown>>> => {
	const ids = filas.map((f) => f.id);
	const [conteos, mias, vive] = await Promise.all([
		respondCounts(ids),
		userId ? mineResponds(userId, ids) : Promise.resolve({} as Record<string, string[]>),
		homeOf([...new Set(filas.map((f) => f.author_id))])
	]);
	const out: Record<string, Record<string, unknown>> = {};
	for (const f of filas) {
		out[f.id] = {
			adhesiones: conteos[f.id] ?? {},
			mis_adhesiones: userId ? (mias[f.id] ?? []) : [],
			author_vive_en: vive[f.author_id] ?? null
		};
	}
	return out;
}

// ---- store/feed (era services/store.ts) ----


export const COLUMNAS =
	'id, author_id, author_username, categoria, titulo, cuerpo, tag, foto, lat, lng, zone, regla_resolucion, resolved, estilo, vistas, created_at, updated_at, expires_at, precio, lugar, flex_price, disponible, categoria_accent, categoria_icon';

export type PostRow = {
	id: string;
	author_id: string;
	author_username: string;
	author_tipo_cuenta: string;
	grupo_id: string | null;
	grupo_slug: string | null;
	grupo_nombre: string | null;
	categoria: string;
	titulo: string;
	cuerpo: string;
	tag: string | null;
	foto: string | null;
	lat: number | null;
	lng: number | null;
	zone: string | null;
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
		grupo_nombre: groups.name,
		categoria: categories.slug,
		titulo: posts.title,
		cuerpo: posts.body,
		tag: posts.tag,
		foto: posts.photo,
		lat: posts.lat,
		lng: posts.lng,
		zone: posts.zone,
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
		categoria_icon: categories.icon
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
	const filas = await baseFeedQuery().where(and(vigente(), eq(posts.id, id))).limit(1);
	return filas[0] ? normalizeRow(filas[0] as Record<string, unknown>) : null;
}

/** Detalle sin filtro de resuelta (vigente aunque resuelta; autor activo: AUTH-12; grupo vigente: GRUP-03). */
export const postDetailById = async (id: string): Promise<PostRow | null> => {
	const filas = await baseFeedQuery()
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
	return filas[0] ? normalizeRow(filas[0] as Record<string, unknown>) : null;
}

// POSTA_DETALLE crudo eliminado: el detalle usa postDetailById (Drizzle, misma semántica).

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
		grupo_nombre: r.grupo_nombre ?? null,
		categoria: r.categoria,
		titulo: r.titulo,
		cuerpo: r.cuerpo,
		tag: r.tag,
		foto: r.foto,
		lat: r.lat,
		lng: r.lng,
		zone: r.zone,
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
		items
	};
}

const ITEM_KINDS = ['location', 'date', 'url', 'image', 'attribute'];

// Falla 400 con el campo puntual (items[i].data.campo) para que el
// formulario marque el renglón exacto. Usa los esquemas compartidos
// (FUND-02): Lat/Lng/FotoUrl de posta-shared, no rangos a mano.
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
					if (!Number.isFinite(n) || n <= 0) campo(i, 'value', 'el precio tiene que ser un número mayor a 0');
				}
			}
			if (key === 'moneda') {
				if (!(CURRENCIES as readonly string[]).includes(val))
					campo(i, 'value', `la moneda vale ${(CURRENCIES as readonly string[]).join(', ')}`);
			}
		} else if (it.kind === 'location') {
			if (typeof d['lat'] !== 'number' || !v.safeParse(LatSchema, d['lat']).success)
				campo(i, 'lat', 'lat fuera de rango');
			if (typeof d['lng'] !== 'number' || !v.safeParse(LngSchema, d['lng']).success)
				campo(i, 'lng', 'lng fuera de rango');
		} else if (it.kind === 'date') {
			if (typeof d['start'] !== 'string' || !d['start'].trim())
				campo(i, 'start', 'fecha de inicio requerida');
			if (Number.isNaN(Date.parse(d['start'] as string)))
				campo(i, 'start', 'fecha inválida');
		} else {
			if (typeof d['url'] !== 'string' || !d['url'].trim())
				campo(i, 'url', 'url requerida');
			if (!isValidHttpUrl((d['url'] as string).trim()))
				campo(i, 'url', 'tiene que ser una URL http/https');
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
		const claves = new Set(
			items
				.filter((it) => it.kind === 'attribute')
				.map((it) => String(((it.data as Record<string, unknown>)?.['key'] as string) ?? '').trim())
		);
		if (!claves.has('precio'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: la venta pide el renglón precio',
				cause: { field: 'items' }
			});
		if (!claves.has('moneda'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: la venta pide el renglón moneda',
				cause: { field: 'items' }
			});
	}
}

export const templateSchemaOf = async (
	categoria: string
): Promise<Array<{ kind: string; key: string; required: boolean }>> => {
	const filas = await orm()
		.select({ esquema: sql<string>`${templates.templateSchema}::TEXT`.as('esquema') })
		.from(templates)
		.innerJoin(categories, eq(categories.id, templates.categoryId))
		.where(eq(categories.slug, categoria))
		.limit(1);
	const r = filas[0];
	if (!r) return [];
	try {
		const v = JSON.parse(r.esquema);
		return Array.isArray(v) ? v : [];
	} catch {
		throw new HTTPException(500, { message: 'Error interno del servidor' });
	}
}

// Coerce estricta a boolean: true/false, "true"/"1" y 1; resto es 400.
export const coerceBoolean = (nombre: string, v: unknown): boolean => {
	if (v === true || v === 'true' || v === '1' || v === 1) return true;
	if (v === false || v === 'false' || v === '0' || v === 0) return false;
	throw new HTTPException(400, {
		message: 'Datos inválidos: ' + `${ nombre} vale true o false`,
		cause: { field: nombre }
	});
}

export type CreatePostRaw = {
	categoria: string;
	titulo: string;
	cuerpo?: string | null;
	tag?: string | null;
	foto?: string | null;
	zone?: string | null;
	lat?: number | null;
	lng?: number | null;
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
	if (t.length > POST_LIMITS.titulo.max)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${ nombre} mide 1 a 120 caracteres`, cause: { field: nombre } });
	return t;
}

// Niveles PRIV-01 (única lista: el predicado y los servicios la usan, nadie la copia).
export const VISIBILIDADES = ['publica', 'seguidores', 'cercanos', 'grupo', 'solo_yo'] as const;

// Propósito: validar el nivel al crear/editar; si falla, 400 con campo.
// PRIV-02 no existe: sin ajustes → default publica (comentario, no lectura).
export const validateVisibility = (v: unknown): string => {
	const s = typeof v === 'string' ? v.trim() : '';
	if (!(VISIBILIDADES as readonly string[]).includes(s))
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: vale publica, seguidores, cercanos, grupo o solo_yo', cause: { field: 'visibilidad' } });
	return s;
}

// Núcleo del alta (sin HTTP): valida, inserta, difunde creada y devuelve la posta en formato feed.
// PRIV-02: visibilidad ausente = publica (lo define PRIV-03; sin lectura de ajustes).
// La usa POST /posts (con idempotencia y Location afuera).
export const createPostRow = async (
	userId: string,
	raw: CreatePostRaw
): Promise<Record<string, unknown>> => {
	const categoria = raw.categoria.trim();
	const titulo = raw.titulo.trim();
	const cuerpo = raw.cuerpo?.trim() || '';
	const tag = raw.tag?.trim() || null;
	const foto = raw.foto?.trim() || null;
	const regla = raw.regla_resolucion?.trim() || 'expira';
	if (!['consenso', 'claim', 'expira', 'fija'].includes(regla)) {
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'regla_resolucion: vale consenso, claim, expira o fija',
			cause: { field: 'regla_resolucion' }
		});
	}
	if ((raw.lat != null) !== (raw.lng != null))
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'lat y lng van juntos o no van',
			cause: { field: 'lat' }
		});
	const catFilas = await orm()
		.select({ id: categories.id })
		.from(categories)
		.where(and(eq(categories.slug, categoria), eq(categories.active, true)))
		.limit(1);
	const cat = catFilas[0];
	if (!cat)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoria: categoría desconocida', cause: { field: 'categoria' } });
	// GRUP-03: autoría en nombre del grupo. PRIV-01 inexistente: sin filtro extra (comentario).
	let grupoId: string | null = null;
	const grupoSlug = (raw.grupo_slug ?? '').toString().trim() || (raw.grupo_id ?? '').toString().trim() ? ((raw.grupo_slug ?? raw.grupo_id ?? '') as string).trim() : '';
	if (grupoSlug) {
		const { groupIdBySlug } = await import('../groups/common.ts');
		const { canActAs } = await import('../groups/common.ts');
		const { userIsAdmin } = await import('../../middleware/auth.ts');
		const gid = /^[0-9a-f-]{36}$/i.test(grupoSlug) ? grupoSlug : await groupIdBySlug(grupoSlug);
		if (!gid) throw new HTTPException(404, { message: 'No encontrado' });
		const esAdmin = await userIsAdmin(userId).catch(() => false);
		if (!(await canActAs(userId, gid, 'publicar', esAdmin)))
			throw new HTTPException(403, { message: 'Prohibido' });
		grupoId = gid;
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
	if (isGroupPost(visibilidad) && !grupoId)
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: grupo pide publicar en un grupo', cause: { field: 'visibilidad' } });
	let zone = raw.zone?.trim() || null;
	if (!zone && raw.lat != null && raw.lng != null) {
		const bounds = await orm()
			.select({
				name: zones.name,
				boundary: sql<string>`${zones.boundary}::TEXT`.as('boundary')
			})
			.from(zones)
			.where(isNotNull(zones.boundary));
		const polys = bounds.flatMap((b) => {
			try {
				return [{ name: b.name, boundary: JSON.parse(b.boundary) as unknown }];
			} catch {
				return [];
			}
		});
		zone = decideZone(null, raw.lat, raw.lng, polys);
	}
	if (categoria === 'venta_oferta') {
		if (!foto)
			throw new HTTPException(400, { message: 'Datos inválidos: foto: la venta pide foto', cause: { field: 'foto' } });
		if (!zone)
			throw new HTTPException(400, {
				message: 'Datos inválidos: zone: la venta pide zona verificada o escrita',
				cause: { field: 'zone' }
			});
	}
	const ins = await orm().transaction(async (tx) => {
		const head = await tx
			.insert(posts)
			.values({
				authorId: userId,
				groupId: grupoId,
				categoryId: cat.id,
				title: titulo,
				body: cuerpo,
				tag,
				photo: foto,
				zone,
				lat: raw.lat ?? null,
				lng: raw.lng ?? null,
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
		const lista = raw.items ?? [];
		for (let i = 0; i < lista.length; i++) {
			const it = lista[i]!;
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
	const fila = ins[0];
	if (!fila) throw new HTTPException(500, { message: 'Error interno del servidor' });
	log.info(JSON.stringify({ evento: 'posta creada', ...{ postaId: (fila as { id: string }).id } }));
	// MED-01: si la foto apunta a un medio propio, se marca usado (INFRA-02 no lo purga).
	if (foto) {
		const m = /^https?:\/\/[^/]+(\/media\/[0-9a-f-]{36})/i.exec(foto) ?? /^(\/media\/[0-9a-f-]{36})/i.exec(foto);
		if (m) {
			const { markMediaUsage } = await import('../media/common.ts');
			await markMediaUsage(m[1].split('?')[0].split('/').pop()!, `posta:${(fila as { id: string }).id}`);
		}
	}
	const activa = await activePostById((fila as { id: string }).id);
	if (!activa) throw new HTTPException(404, { message: 'No encontrado' });
	return { ...postJson(activa, await itemsOf((fila as { id: string }).id)), adhesiones: {}, mis_adhesiones: [], guardada: false };
}

/** Lista activa paginada (ordenada por creada desc). POST-20: delega en
 * searchPosts, única consulta de listado (sin consulta propia). */
export const listActivePosts = async (
	limit: number,
	offset: number
): Promise<{ filas: PostRow[]; total: string }> => {
	const { filas, total } = await searchPosts({}, null, limit, offset);
	return { filas: filas as unknown as PostRow[], total };
}

/** Items de una posta ordenados por posición, con data parseada. */
export const itemsOf = async (postaId: string): Promise<Record<string, unknown>[]> => {
	const filas = await orm()
		.select({
			kind: postItems.kind,
			label: postItems.label,
			data: sql<string>`${postItems.data}::TEXT`.as('data'),
			position: postItems.position
		})
		.from(postItems)
		.where(eq(postItems.postId, postaId))
		.orderBy(asc(postItems.position));
	return filas.map((it) => ({ ...it, data: JSON.parse(it.data) }));
}

/** Feed global paged: solo vigentes (sin borrada, resuelta ni vencida). */
// Si zona viene no vacía filtra por posts.zone exacto; si categories trae
// slugs (coma-separados) filtra por categoria. Delega en searchPosts (POST-09).
export const listFeed = async (
	limit: number,
	offset: number,
	zona?: string | null,
	categoriaSlugs?: string[]
): Promise<{ filas: PostRow[]; total: string }> => {
	const { filas, total } = await searchPosts(
		{ zona: zona ?? null, categories: categoriaSlugs ?? [] },
		null,
		limit,
		offset
	);
	return { filas: filas as unknown as PostRow[], total };
}

// Extras del feed por lote (sin N+1): n_mensajes, ultimos_mensajes (máx 2 asc) y n_guardados.
export const feedExtras = async (ids: string[]): Promise<Record<string, Record<string, unknown>>> => {
	const out: Record<string, Record<string, unknown>> = {};
	for (const id of ids) out[id] = { n_mensajes: 0, ultimos_mensajes: [], n_guardados: 0 };
	if (!ids.length) return out;
	const conteos = await orm()
		.select({ postaId: postMessages.contextId, total: sql<string>`COUNT(*)`.as('total') })
		.from(postMessages)
		.where(inArray(postMessages.contextId, ids))
		.groupBy(postMessages.contextId);
	for (const c of conteos) out[c.postaId]!.n_mensajes = Number(c.total);
	const msgs = await orm()
		.select({
			postaId: postMessages.contextId,
			cuerpo: postMessages.body,
			createdAt: postMessages.createdAt,
			authorUsername: users.username
		})
		.from(postMessages)
		.innerJoin(users, eq(users.id, postMessages.authorId))
		.where(inArray(postMessages.contextId, ids))
		.orderBy(desc(postMessages.createdAt))
		.limit(ids.length * 2);
	const porPosta: Record<string, Array<{ author_username: string; cuerpo: string; created_at: string }>> = {};
	for (const m of msgs) {
		(porPosta[m.postaId] ??= []).push({
			author_username: m.authorUsername,
			cuerpo: m.cuerpo,
			created_at: m.createdAt instanceof Date ? m.createdAt.toISOString() : String(m.createdAt)
		});
	}
	for (const [id, lista] of Object.entries(porPosta)) out[id]!.ultimos_mensajes = lista.slice(0, 2).reverse();
	const guards = await orm()
		.select({ postaId: postInteractions.postId, total: sql<string>`COUNT(*)`.as('total') })
		.from(postInteractions)
		.where(and(inArray(postInteractions.postId, ids), eq(postInteractions.type, SAVED_TYPE)))
		.groupBy(postInteractions.postId);
	for (const g of guards) out[g.postaId]!.n_guardados = Number(g.total);
	return out;
}

// ---- buscar (era services/buscar.ts) ----


export type PostFilters = {
	texto?: string | null;
	categories?: string[];
	zona?: string | null;
	autor?: string | null;
	grupo?: string | null;
	desde?: string | null;
	hasta?: string | null;
	atributoClave?: string | null;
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
export const searchPosts = async (
	filtros: PostFilters,
	visor: string | null,
	limit: number,
	offset: number
): Promise<{ filas: Record<string, unknown>[]; total: string }> => {
	const conds = [vigente(), visibleTo(visor)];
	if (filtros?.origen === 'siguiendo') {
		if (!visor) return { filas: [], total: '0' };
		const v = sql`${visor}::uuid`;
		conds.push(
			sql`(EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'sigue' AND "vinculos"."estado" = 'aceptado') OR ("postas"."grupo_id" IS NOT NULL AND EXISTS (SELECT 1 FROM "grupo_miembros" WHERE "grupo_miembros"."grupo_id" = "postas"."grupo_id" AND "grupo_miembros"."user_id" = ${v} AND "grupo_miembros"."estado" = 'activo')))`
		);
	}
	if (visor) {
		const { blockedWith, mutedIds } = await import('../../../api/modules/social/common.ts');
		const [b, s] = await Promise.all([blockedWith(visor), mutedIds(visor)]);
		const excl = new Set([...b, ...s]);
		if (excl.size > 0) {
			const ids = [...excl].map((id) => sql`${id}::uuid`);
			conds.push(sql`${posts.authorId} NOT IN (${sql.join(ids, sql`, `)})`);
		}
	}
	const f = filtros ?? {};
	if (f.zona) conds.push(eq(posts.zone, f.zona));
	if (f.categories?.length) conds.push(inArray(categories.slug, f.categories));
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
	if (f.texto) {
		const q = `%${f.texto.trim()}%`;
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
	const tieneFiltroAtributo = !!(f.atributoClave?.trim());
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
		const clave = f.atributoClave!.trim().toLowerCase();
		const valor = f.atributoValor?.trim();
		condsFinal.push(
			sql`EXISTS (SELECT 1 FROM "user_atributos" WHERE "user_atributos"."user_id" = "postas"."author_id" AND lower("user_atributos"."clave") = lower(${ clave}) AND "user_atributos"."visible" = true${valor ? sql` AND "user_atributos"."valor" ILIKE ${'%' + valor + '%'}` : sql``})`
		);
	}
	const filas = await q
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
	const normalizadas = (filas as Record<string, unknown>[]).map((r) => normalizeRowExport(r));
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
		filas: normalizadas.map((r) => {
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


// Resuelve el dueño de la posta del :id para requerirDueño (pública: ajena es
// 403). Borrada o inexistente es null (404); el :id malformado también es null.
export const postOwnerOf = async (c: Context, _userId: string): Promise<string | null> => {
	let id: string;
	try {
		id = c.req.param('id') ?? '';
	} catch {
		return null;
	}
	if (!id) return null;
	const filas = await orm()
		.select({ authorId: posts.authorId })
		.from(posts)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.limit(1);
	return filas[0]?.authorId ?? null;
}

// Propósito: autor o quien puede publicar por el grupo (GRUP-03).
export const canEditPost = async (userId: string, id: string): Promise<boolean> => {
	let f: { authorId: string; grupoId: string | null } | undefined;
	try {
		const filas = await orm()
			.select({ authorId: posts.authorId, grupoId: posts.groupId })
			.from(posts)
			.where(and(eq(posts.id, id), eq(posts.deleted, false)))
			.limit(1);
		f = filas[0];
	} catch {
		return false;
	}
	if (!f) return false;
	if (f.authorId === userId) return true;
	if (!f.grupoId) return false;
	const { canActAs } = await import('../groups/common.ts');
	const { userIsAdmin } = await import('../../middleware/auth.ts');
	const esAdmin = await userIsAdmin(userId).catch(() => false);
	return canActAs(userId, f.grupoId, 'publicar', esAdmin);
}
// GRUP-03: la posta de grupo se edita con puedeActuarComo('publicar'); la propia, el autor.
// PRIV-01 inexistente: sin filtro extra (comentario).
export const requireAuthorOrGroupRole = () => {
	return async (c: Context, next: Next): Promise<Response | void> => {
		const me = userOf(c);
		let id: string;
		try {
			id = c.req.param('id') ?? '';
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		let f: { authorId: string; grupoId: string | null; deleted: boolean } | undefined;
		try {
			const filas = await orm()
				.select({ authorId: posts.authorId, grupoId: posts.groupId, deleted: posts.deleted })
				.from(posts)
				.where(eq(posts.id, id))
				.limit(1);
			f = filas[0];
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		if (!f) throw new HTTPException(404, { message: 'No encontrado' });
		if (f.authorId === me.userId) {
			await next();
			return;
		}
		if (f.grupoId) {
			const { canActAs } = await import('../groups/common.ts');
			const { userIsAdmin } = await import('../../middleware/auth.ts');
			const esAdmin = await userIsAdmin(me.userId).catch(() => false);
			if (await canActAs(me.userId, f.grupoId, 'publicar', esAdmin)) {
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
	const filas = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	return { id: userId, rol: filas[0]?.rol ?? 'user' };
}

// Detalle público (vigente aunque resuelta); 404 único sin oráculo:
// inexistente, borrada, vencida o invisible (PRIV-01: puedeVer) dan el mismo 404.
// La vista cuenta 1 vez por visitante cada 24h (nunca el autor); la lectura
// sale primero y la escritura no la bloquea (se suma después de leer).
// userId opcional: sin sesión mis_adhesiones es [] y guardada es false.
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
		const { blockedBetween } = await import('../../../api/modules/social/common.ts');
		if (await blockedBetween(vid, (r as unknown as Record<string, string>).author_id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const [conteos, mias, vive, guardadas] = await Promise.all([
		respondCounts([id]),
		vid ? mineResponds(vid, [id]) : Promise.resolve({} as Record<string, string[]>),
		homeOf([r.author_id]),
		vid ? savedSetOf(vid, [id]) : Promise.resolve(new Set<string>())
	]);
	const sumo = await recordView(id, r.author_id, vid, ip);
	const vistas = r.vistas + (sumo ? 1 : 0);
	return {
		...postJson({ ...r, vistas }, await itemsOf(id)),
		adhesiones: conteos[id] ?? {},
		mis_adhesiones: vid ? (mias[id] ?? []) : [],
		guardada: vid ? guardadas.has(id) : false,
		author_vive_en: vive[r.author_id] ?? null
	};
}

// ---- editar (era services/editar.ts) ----


// Texto libre 1–120; null/vacío lo borra.
const text120 = (nombre: string, v: unknown): string | null => {
	if (v === undefined || v === null) return null;
	const t = String(v).trim();
	if (!t) return null;
	if (t.length > POST_LIMITS.titulo.max)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${ nombre} mide 1 a 120 caracteres` });
	return t;
}

// Edita la posta (la autoría la exige el guard único: ajena es 403).
export const editPost = async (
	userId: string,
	id: string,
	raw: {
		categoria?: string;
		titulo?: string;
		cuerpo?: string;
		tag?: string | null;
		foto?: string | null;
		zone?: string | null;
		lat?: number | null;
		lng?: number | null;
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
		'foto',
		'zone',
		'lat',
		'lng',
		'precio',
		'lugar',
		'flex_price',
		'disponible',
		'visibilidad',
		'estilo'
	] as const;
	if (keys.every((k) => raw[k] === undefined))
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'nada para editar' });
	if ((raw.lat != null) !== (raw.lng != null))
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'lat y lng van juntos o no van'
		});
	let categoriaId: string | null = null;
	if (raw.categoria !== undefined) {
		const filas = await orm()
			.select({ id: categories.id })
			.from(categories)
			.where(and(eq(categories.slug, raw.categoria.trim()), eq(categories.active, true)))
			.limit(1);
		if (!filas[0])
			throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoría desconocida' });
		categoriaId = filas[0].id;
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
	if (raw.foto !== undefined) cambios['photo'] = raw.foto?.trim() || null;
	if (raw.zone !== undefined) cambios['zone'] = raw.zone?.trim() || null;
	if (raw.lat !== undefined) cambios['lat'] = raw.lat;
	if (raw.lng !== undefined) cambios['lng'] = raw.lng;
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
			const filas = await orm().select({ grupoId: posts.groupId }).from(posts).where(and(eq(posts.id, id), eq(posts.deleted, false))).limit(1);
			if (!filas[0]?.grupoId)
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
	log.info(JSON.stringify({ evento: 'posta editada', ...{ postaId: id } }));
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return postJson(r);
}

// ---- borrar (era services/borrar.ts) ----


// Archiva la posta propia o la del grupo con permiso (GRUP-03).
// Propósito: baja lógica idempotente; qué falla si: segunda vez era 404.
// Efecto: borrada desaparece del feed/mapa/guardados/búsqueda, 200 siempre al dueño.
export const deletePostRow = async (userId: string, id: string): Promise<void> => {
	// El guard único ya exigió autoría (FUND-04); acá no se revalida.
	const devueltas = await orm()
		.update(posts)
		.set({ deleted: true, deletedAt: sql`now()` })
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.returning({ id: posts.id });
	if (devueltas.length > 0) {
		log.info(JSON.stringify({ evento: 'posta borrada', ...{ postaId: id } }));
		return;
	}
	// Idempotente: ya borrada y con permiso da 200; inexistente/ajena da 404
	// (el guard deja pasar la propia borrada para llegar acá).
	const filas = await orm()
		.select({ id: posts.id })
		.from(posts)
		.where(eq(posts.id, id))
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	void userId;
	return;
}

// ---- resolver (era services/resolver.ts) ----


// SOC-13: avisa a adheridos y guardados (una vez por usuario, sin el autor).
export const notifyResolved = async (postaId: string): Promise<void> => {
	try {
		const { postInteractions, posts: tablaPostas } = await import('../../../schema.ts');
		const { notify } = await import('../../../api/modules/social/common.ts');
		const p = await orm().select({ authorId: tablaPostas.authorId }).from(tablaPostas).where(eq(tablaPostas.id, postaId)).limit(1);
		const autor = p[0]?.authorId ?? null;
		const filas = await orm().select({ userId: postInteractions.userId }).from(postInteractions).where(eq(postInteractions.postId, postaId));
		const vistos = new Set<string>();
		for (const f of filas) {
			if (f.userId === autor || vistos.has(f.userId)) continue;
			vistos.add(f.userId);
			await notify({ destinatario: f.userId, type: 'resuelta', actor: autor, objetoTipo: 'posta', objetoId: postaId, agrupaClave: `resuelta:${postaId}` });
		}
	} catch { /* resolver ya quedó; el aviso es secundario */ }
}

// POST-08: con `claim`, `resolved_by` es la primera persona adherida que se la
// lleva; sin adhesiones, el autor.

// Marca resuelta la posta (el guard único soloAutor ya verificó autoría en la
// ruta; acá no se re-chequea dueño). Expira se cierra sola: 400. Fija nunca
// vence (expires_at null). Idempotente: resuelta dos veces responde 200.
export const resolvePostRow = async (userId: string, id: string): Promise<Record<string, unknown>> => {
	const filas = await orm()
		.select({ reglaResolucion: posts.resolutionRule, resolved: posts.resolved })
		.from(posts)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.limit(1);
	const est = filas[0];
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
export const listPostsPage = async (
	limit: number,
	offset: number,
	userId: string | null = null
): Promise<{ filas: Record<string, unknown>[]; total: string }> => {
	return searchPosts({}, userId, limit, offset);
}

// ---- guardados (era services/guardados.ts) ----


// Guarda idempotente: si ya está devuelve false (el handler responde 200), si no true (201).
export const markSaved = async (userId: string, postaId: string): Promise<boolean> => {
	return interact(postaId, userId, SAVED_TYPE);
}

// Quita idempotente: siempre 204 aunque no existiera.
export const unmarkSaved = async (userId: string, postaId: string): Promise<void> => {
	await uninteract(postaId, userId, SAVED_TYPE);
}

// Lista propia paginada con forma de feed (orden guardado desc).
export const savedPageOf = async (
	userId: string,
	limit: number,
	offset: number
): Promise<{ filas: ReturnType<typeof normalizeRowExport>[]; total: string }> => {
	const filas = await baseFeedRows()
		.innerJoin(postInteractions, eq(postInteractions.postId, posts.id))
		.where(
			and(
				vigente(),
				visibleTo(userId),
				eq(postInteractions.userId, userId),
				eq(postInteractions.type, SAVED_TYPE)
			)
		)
		.orderBy(sql`"posta_interacciones"."created_at" DESC`)
		.limit(limit)
		.offset(offset);
	const conteo = await orm()
		.select({ total: sql<string>`COUNT(*)`.as('total') })
		.from(postInteractions)
		.where(and(eq(postInteractions.userId, userId), eq(postInteractions.type, SAVED_TYPE)));
	return { filas: filas.map((f) => normalizeRowExport(f as Record<string, unknown>)), total: String(conteo[0]?.total ?? '0') };
}

// ---- mensajes (era services/mensajes.ts) ----


const visible = () => {
	return and(
		eq(posts.deleted, false),
		or(isNull(posts.expiresAt), gt(posts.expiresAt, sql`now()`))
	);
}

const requireVisiblePost = async (id: string): Promise<void> => {
	const filas = await orm()
		.select({ id: posts.id })
		.from(posts)
		.where(and(eq(posts.id, id), visible()))
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
}

const postAuthorOf = async (id: string): Promise<string | null> => {
	const filas = await orm().select({ authorId: posts.authorId }).from(posts).where(eq(posts.id, id)).limit(1);
	return filas[0]?.authorId ?? null;
}

// Chat: lista paginada (más nuevos al final; limit/offset cargan hacia atrás).
// Bloqueado con el autor → 404 sin oráculo. Los mensajes son públicos para
// quien ve la posta.
export const listMessageRows = async (
	id: string,
	userId: string | null = null,
	page: { limit?: number; offset?: number } = {}
): Promise<{ mensajes: Record<string, unknown>[]; total: number }> => {
	await requireVisiblePost(id);
	if (userId) {
		const autor = await postAuthorOf(id);
		if (autor && autor !== userId) {
			const { blockedBetween } = await import('../../../api/modules/social/common.ts');
			if (await blockedBetween(userId, autor)) throw new HTTPException(404, { message: 'No encontrado' });
		}
	}
	const limit = Math.min(50, Math.max(1, page.limit ?? 50));
	const offset = Math.max(0, page.offset ?? 0);
	const totalFilas = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(postMessages)
		.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta'), eq(postMessages.deleted, false)));
	const total = Number(totalFilas[0]?.n ?? 0);
	const filas = await orm()
		.select({
			id: postMessages.id,
			author_id: postMessages.authorId,
			cuerpo: postMessages.body,
			editado_at: postMessages.editedAt,
			created_at: postMessages.createdAt
		})
		.from(postMessages)
		.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta'), eq(postMessages.deleted, false)))
		.orderBy(asc(postMessages.createdAt), asc(postMessages.id))
		.limit(limit)
		.offset(offset);
	return { mensajes: filas as Record<string, unknown>[], total };
}

// Chat: publica un mensaje con detecciones del lector (POST-16: bloqueado → 404 sin oráculo).
export const createMessageRow = async (
	userId: string,
	id: string,
	cuerpoRaw: string
): Promise<{ mensaje: Record<string, unknown>; detecciones: ReturnType<typeof readMessage> }> => {
	await requireVisiblePost(id);
	const autor = await postAuthorOf(id);
	if (autor && autor !== userId) {
		const { blockedBetween } = await import('../../../api/modules/social/common.ts');
		if (await blockedBetween(userId, autor)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const cuerpo = validateBody(cuerpoRaw);
	const ins = await orm()
		.insert(postMessages)
		.values({ contextType: "posta" as const, contextId: id, authorId: userId, body: cuerpo })
		.returning({
			id: postMessages.id,
			author_id: postMessages.authorId,
			cuerpo: postMessages.body,
			editado_at: postMessages.editedAt,
			created_at: postMessages.createdAt
		});
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	// SOC-06: avisa al autor y a cada participante del hilo, sin autoaviso
	// (notify() ya filtra uno mismo, bloqueados y silenciados).
	try {
		const { notify } = await import('../../../api/modules/social/common.ts');
		const hilos = await orm()
			.select({ authorId: postMessages.authorId })
			.from(postMessages)
			.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta')));
		const destinos = new Set<string>();
		if (autor && autor !== userId) destinos.add(autor);
		for (const h of hilos) if (h.authorId !== userId) destinos.add(h.authorId);
		for (const d of destinos)
			await notify({ destinatario: d, type: 'mensaje_posta', actor: userId, objetoTipo: 'posta', objetoId: id, agrupaClave: `msg:${id}` });
		// INFRA-04: el cuerpo del mensaje de posta también viaja (el aviso ya publicó).
		try {
			const { publish } = await import('../../../api/modules/events/hub.ts');
			for (const d of destinos)
				await publish(d, { type: 'mensaje_posta', datos: { posta_id: id, mensaje_id: msg.id, cuerpo: msg.cuerpo } });
		} catch { /* el mensaje ya quedó */ }
	} catch { /* el mensaje ya quedó */ }
	return { mensaje: msg as Record<string, unknown>, detecciones: readMessage(cuerpo) };
}

// Edita el propio mensaje dentro de los 15 minutos; ajeno → 403 (sin oráculo:
// el recurso es público para quien ve la posta). El admin modera sin plazo.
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
export const deleteMessageRow = async (userId: string, id: string, mensajeId: string): Promise<void> => {
	await requireVisiblePost(id);
	const { userIsAdmin } = await import('../../middleware/auth.ts');
	const admin = await userIsAdmin(userId).catch(() => false);
	return deleteOwn(mensajeId, userId, { contexto: 'posta', contextoId: id, ajeno: 403, fisico: true, admin });
}

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat.
export const setMeetupRow = async (
	userId: string,
	id: string,
	lugarRaw: string,
	cuandoRaw: string
): Promise<Record<string, unknown>> => {
	const lugar = lugarRaw.trim();
	const cuando = cuandoRaw.trim();
	if (!lugar || [...lugar].length > MESSAGE_LIMITS.encuentro.max || !cuando || [...cuando].length > MESSAGE_LIMITS.encuentro.max) {
		throw fieldError(!lugar ? 'lugar' : [...lugar].length > MESSAGE_LIMITS.encuentro.max ? 'lugar' : 'cuando', 'lugar y cuándo miden 1 a 200 caracteres');
	}
	const autorFilas = await orm()
		.select({ authorId: posts.authorId })
		.from(posts)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.limit(1);
	const autor = autorFilas[0];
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
	const maxFilas = await orm()
		.select({ m: sql<string>`COALESCE(MAX(${postItems.position}), 0)`.as('m') })
		.from(postItems)
		.where(eq(postItems.postId, id));
	const pos = Number(maxFilas[0]?.m ?? 0) + 1;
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

const tiene = (norm: string, claves: string[]): boolean => claves.some((k) => norm.includes(k));

const extractAfter = (norm: string, claves: string[]): string | null => {
	for (const k of claves) {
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


export const viewTemplate = async (slug: string): Promise<{ categoria: string; esquema: unknown }> => {
	const filas = await orm()
		.select({
			categoria: categories.slug,
			esquema: sql<string>`${templates.templateSchema}::TEXT`.as('esquema')
		})
		.from(templates)
		.innerJoin(categories, eq(categories.id, templates.categoryId))
		.where(and(eq(categories.slug, slug), eq(categories.active, true)))
		.limit(1);
	const r = filas[0];
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	return { categoria: r.categoria, esquema: JSON.parse(r.esquema) };
}

// ---- reports (era services/reports.ts) ----



export const REPORT_STATES = REPORT_STATUS;
export const REPORT_REASONS = REPORT_REASON;
export const REPORT_OBJECTS = REPORT_OBJECT;

export type { ReportStatus, ReportReason, ReportObject };

export const isReportState = (e: unknown): e is ReportStatus => {
	return typeof e === 'string' && (REPORT_STATES as readonly string[]).includes(e);
}

export const isReportReason = (e: unknown): e is ReportReason => {
	return typeof e === 'string' && (REPORT_REASONS as readonly string[]).includes(e);
}

export const isReportObject = (e: unknown): e is ReportObject => {
	return typeof e === 'string' && (REPORT_OBJECTS as readonly string[]).includes(e);
}

// Motivo de la lista cerrada; fuera de lista es 400 con campo.
export const validateNewReason = (raw: unknown): ReportReason => {
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!isReportReason(t))
		throw new HTTPException(400, {
			message: `Datos inválidos: motivo vale ${REPORT_REASONS.join(', ')}`
		});
	return t;
}

// Detalle opcional de hasta 200 caracteres; más largo es 400 con campo.
export const validateDetail = (raw: unknown): string | null => {
	if (raw === undefined || raw === null || raw === '') return null;
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!t) return null;
	if (t.length > REPORT_LIMITS.detalle.max)
		throw new HTTPException(400, {
			message: 'Datos inválidos: detalle mide hasta 200 caracteres'
		});
	return t;
}

// Dueño de cada objeto para el anti-autorreporte: posta su autor (no
// borrada), perfil el propio usuario (no dado de baja), grupo su creador
// (no borrado), mensaje su autor (no borrado). Ausente o borrado es null (404 sin oráculo).
const reportOwnerOf = async (objetoTipo: ReportObject, objetoId: string): Promise<string | null> => {
	if (objetoTipo === 'posta') {
		const f = await orm().select({ a: posts.authorId }).from(posts).where(and(eq(posts.id, objetoId), eq(posts.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	if (objetoTipo === 'perfil') {
		const f = await orm().select({ a: users.id }).from(users).where(and(eq(users.id, objetoId), eq(users.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	if (objetoTipo === 'grupo') {
		const f = await orm().select({ a: groups.createdBy }).from(groups).where(and(eq(groups.id, objetoId), eq(groups.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	const f = await orm().select({ a: postMessages.authorId }).from(postMessages).where(and(eq(postMessages.id, objetoId), eq(postMessages.deleted, false))).limit(1);
	return f[0]?.a ?? null;
}

// Reporta idempotente en la tabla única: si ya reportó devuelve false (200),
// si no true (201). Lo propio es 400; objeto ausente es 404.
// PENDIENTE (MOD-01): N de reports distintos que oculta preventivo hasta
// revisión, sin decidir — no se oculta nada automáticamente.
export const reportObject = async (
	reporterId: string,
	objetoTipo: ReportObject,
	objetoId: string,
	motivo: ReportReason,
	detalle: string | null
): Promise<boolean> => {
	const dueno = await reportOwnerOf(objetoTipo, objetoId);
	if (!dueno) throw new HTTPException(404, { message: 'No encontrado' });
	if (dueno === reporterId)
		throw new HTTPException(400, { message: 'Datos inválidos: no podés reportObject lo propio' });
	const existe = await orm()
		.select({ id: reports.id })
		.from(reports)
		.where(and(eq(reports.objectType, objetoTipo), eq(reports.objectId, objetoId), eq(reports.reporterId, reporterId)))
		.limit(1);
	if (existe[0]) return false;
	const ins = await orm()
		.insert(reports)
		.values({ objectType: objetoTipo, objectId: objetoId, reporterId, reason: motivo, detail: detalle })
		.onConflictDoNothing()
		.returning({ id: reports.id });
	return ins.length > 0;
}

// Motivo texto libre 1–200 recortado; vacío o largo es 400.
export const validateReason = (raw: unknown): string => {
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!t || t.length > REPORT_LIMITS.motivo.max)
		throw new HTTPException(400, {
			message: 'Datos inválidos: motivo mide 1 a 200 caracteres'
		});
	return t;
}

// Reporta idempotente: si ya reportó devuelve false (200), si no true (201).
export const reportPostRow = async (
	reporterId: string,
	postaId: string,
	motivo: string
): Promise<boolean> => {
	const existe = await orm()
		.select({ id: postReports.id })
		.from(postReports)
		.where(and(eq(postReports.postId, postaId), eq(postReports.reporterId, reporterId)))
		.limit(1);
	if (existe[0]) return false;
	await orm()
		.insert(postReports)
		.values({ postId: postaId, reporterId, reason: motivo })
		.onConflictDoNothing();
	return true;
}

// Lista paginada de reports de posts desde la tabla única (limit/offset ya
// acotados por paginacion(), base admin). Forma igual que antes + detalle.
// estado filtra por allowlist (pendiente|revisado|descartado); inválido es 400.
export const listReportRows = async (
	limit: number,
	offset: number,
	estado?: string
): Promise<{ filas: Record<string, unknown>[]; total: string }> => {
	const e = (estado ?? '').trim();
	if (e && !isReportState(e))
		throw new HTTPException(400, {
			message: `Datos inválidos: estado vale ${REPORT_STATES.join(', ')}`
		});
	const conds = [eq(reports.objectType, 'posta')];
	if (e) conds.push(eq(reports.status, e as ReportStatus));
	const filas = await orm()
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
	const conteo = await orm().select({ total: sql<string>`COUNT(*)`.as('total') }).from(reports).where(and(...conds));
	return { filas: filas as Record<string, unknown>[], total: String(conteo[0]?.total ?? '0') };
}

// Fila de reporte por id; ausente es 404. Lo usa PATCH /admin/reports/:id
// (MOD-03) para resolver el objeto antes de delegar en actuar().
export const reportById = async (id: string): Promise<{ objetoTipo: ReportObject; objetoId: string }> => {
	const filas = await orm()
		.select({ objetoTipo: reports.objectType, objetoId: reports.objectId })
		.from(reports)
		.where(eq(reports.id, id))
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return filas[0] as { objetoTipo: ReportObject; objetoId: string };
}

// Cambia el estado con allowlist; estado fuera de lista es 400, id ausente es 404.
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
	const filas = await orm()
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
	return filas[0] as Record<string, unknown>;
}

// ---- vistas (era services/vistas.ts) ----


// Intención: un visitante cuenta una vez cada 24h; el autor nunca.
// Decide la clave (usuario o IP hasheada), purga la ventana vencida e
// inserta; si ya existe, no suma. Falla si: la base falla (se ignora afuera).
export const recordView = async (
	postaId: string,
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
				and(eq(postViews.postId, postaId), lt(postViews.createdAt, sql`now() - interval '24 hours'`))
			);
		const ins = await orm()
			.insert(postViews)
			.values({ postId: postaId, visitor: visitante } as never)
			.onConflictDoNothing()
			.returning({ id: postViews.id });
		if (!ins[0]) return false;
		await orm()
			.update(posts)
			.set({ views: sql`${posts.views} + 1` })
			.where(eq(posts.id, postaId));
		return true;
	} catch {
		return false;
	}
}
