// TYPE: Functional
// ROLE: Persistencia y núcleo del alta de postas (Drizzle relacional + reglas sin HTTP).
// RESPONSIBILITY: Mapear filas a feed, validar items/estilo/zona e insertar la posta con eventos.
// MAIN OPERATION: crearPosta valida e inserta (la usan POST /postas y borradores/publicar).

import { and, asc, eq, isNotNull, isNull, or, gt, sql } from 'drizzle-orm';
import { orm, log } from '../../../db.ts';
import { HTTPException } from 'hono/http-exception';
import { difundir } from '../../../tablero.ts';
import { decidirZona } from './zona.ts';
import { normalizarEstilo } from './estilo.ts';
import { categorias, plantillas, postaItems, postas, users, zones } from '../../../schema.ts';

export const COLUMNAS =
	'id, author_id, author_username, categoria, titulo, cuerpo, tag, foto, lat, lng, zone, pos_x, pos_y, regla_resolucion, resolved, estilo, created_at, expires_at';

export interface PostaRow {
	id: string;
	author_id: string;
	author_username: string;
	categoria: string;
	titulo: string;
	cuerpo: string;
	tag: string | null;
	foto: string | null;
	lat: number | null;
	lng: number | null;
	zone: string | null;
	pos_x: number | null;
	pos_y: number | null;
	regla_resolucion: string;
	resolved: boolean;
	estilo: string;
	created_at: string;
	expires_at: string | null;
}

// Columnas del feed (espejo de v_postas_activas + POSTA_DETALLE): un solo select base Drizzle.
function columnasFeed() {
	return {
		id: postas.id,
		author_id: postas.authorId,
		author_username: users.username,
		categoria: categorias.slug,
		titulo: postas.titulo,
		cuerpo: postas.cuerpo,
		tag: postas.tag,
		foto: postas.foto,
		lat: postas.lat,
		lng: postas.lng,
		zone: postas.zone,
		pos_x: postas.posX,
		pos_y: postas.posY,
		regla_resolucion: postas.reglaResolucion,
		resolved: postas.resolved,
		estilo: sql<string>`${postas.estilo}::TEXT`.as('estilo'),
		created_at: postas.createdAt,
		expires_at: postas.expiresAt
	};
}

function baseFeed() {
	return orm()
		.select(columnasFeed())
		.from(postas)
		.innerJoin(users, eq(users.id, postas.authorId))
		.innerJoin(categorias, eq(categorias.id, postas.categoriaId));
}

/** Filtro de vigencia de la vista v_postas_activas (no borrada, no resuelta, no vencida). */
export function vigente() {
	return and(
		eq(postas.deleted, false),
		eq(postas.resolved, false),
		or(isNull(postas.expiresAt), gt(postas.expiresAt, sql`now()`))
	);
}

function normalizarFila(r: Record<string, unknown>): PostaRow {
	const o = r as Record<string, unknown> & {
		created_at: unknown;
		expires_at: unknown;
		estilo: unknown;
	};
	return {
		...(r as unknown as PostaRow),
		estilo: typeof o['estilo'] === 'string' ? (o['estilo'] as string) : JSON.stringify(o['estilo'] ?? {}),
		created_at:
			o['created_at'] instanceof Date ? o['created_at'].toISOString() : String(o['created_at']),
		expires_at:
			o['expires_at'] == null
				? null
				: o['expires_at'] instanceof Date
					? o['expires_at'].toISOString()
					: String(o['expires_at'])
	};
}

/** Una posta activa por id (espejo de SELECT ... FROM v_postas_activas WHERE id). */
export async function postaActivaPorId(id: string): Promise<PostaRow | null> {
	const filas = await baseFeed().where(and(vigente(), eq(postas.id, id))).limit(1);
	return filas[0] ? normalizarFila(filas[0] as Record<string, unknown>) : null;
}

/** Detalle sin filtro de resuelta (vigente aunque resuelta; espejo de POSTA_DETALLE). */
export async function postaDetallePorId(id: string): Promise<PostaRow | null> {
	const filas = await baseFeed()
		.where(
			and(
				eq(postas.id, id),
				eq(postas.deleted, false),
				or(isNull(postas.expiresAt), gt(postas.expiresAt, sql`now()`))
			)
		)
		.limit(1);
	return filas[0] ? normalizarFila(filas[0] as Record<string, unknown>) : null;
}

// POSTA_DETALLE crudo eliminado: el detalle usa postaDetallePorId (Drizzle, misma semántica).

export function postaJson(r: PostaRow, items: unknown[] = []): Record<string, unknown> {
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
		categoria: r.categoria,
		titulo: r.titulo,
		cuerpo: r.cuerpo,
		tag: r.tag,
		foto: r.foto,
		lat: r.lat,
		lng: r.lng,
		zone: r.zone,
		pos_x: r.pos_x,
		pos_y: r.pos_y,
		regla_resolucion: r.regla_resolucion,
		resolved: r.resolved,
		estilo,
		created_at: r.created_at,
		expires_at: r.expires_at,
		items
	};
}

export async function usernameDe(userId: string): Promise<string | undefined> {
	const filas = await orm()
		.select({ username: users.username })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	return filas[0]?.username;
}

const ITEM_KINDS = ['location', 'date', 'url', 'image', 'attribute'];

export function validarItems(
	items: Array<{ kind: string; data: unknown }>,
	esquema: Array<{ kind: string; key: string; required: boolean }>
): void {
	for (const it of items) {
		if (!ITEM_KINDS.includes(it.kind))
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `item kind desconocido: ${it.kind}`
			});
		const d = (it.data !== null && typeof it.data === 'object' ? it.data : {}) as Record<
			string,
			unknown
		>;
		const ok =
			it.kind === 'attribute'
				? typeof d['key'] === 'string' && (d['key'] as string) !== '' && d['value'] !== undefined
				: it.kind === 'location'
					? typeof d['lat'] === 'number' && typeof d['lng'] === 'number'
					: it.kind === 'date'
						? typeof d['start'] === 'string' && (d['start'] as string) !== ''
						: typeof d['url'] === 'string' && (d['url'] as string) !== '';
		if (!ok)
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `item ${it.kind} trae data incompleta`
			});
	}
	for (const req of esquema.filter((r) => r.required)) {
		if (!items.some((it) => it.kind === req.kind)) {
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `falta item ${req.kind} (${req.key})`
			});
		}
	}
}

export async function esquemaDe(
	categoria: string
): Promise<Array<{ kind: string; key: string; required: boolean }>> {
	const filas = await orm()
		.select({ esquema: sql<string>`${plantillas.esquema}::TEXT`.as('esquema') })
		.from(plantillas)
		.innerJoin(categorias, eq(categorias.id, plantillas.categoriaId))
		.where(eq(categorias.slug, categoria))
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

export function esUuid(v: string): boolean {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

export interface CrearPostaRaw {
	categoria: string;
	titulo: string;
	cuerpo?: string | null;
	tag?: string | null;
	foto?: string | null;
	zone?: string | null;
	lat?: number | null;
	lng?: number | null;
	regla_resolucion?: string | null;
	items?: Array<{ kind: string; label?: string; data: unknown }>;
	estilo?: unknown;
}

// Núcleo del alta (sin HTTP): valida, inserta, difunde creada y devuelve la posta en formato feed.
// La usan POST /postas (con idempotencia y Location afuera) y borradores/publicar.
export async function crearPosta(
	userId: string,
	raw: CrearPostaRaw
): Promise<Record<string, unknown>> {
	const categoria = raw.categoria.trim();
	const titulo = raw.titulo.trim();
	const cuerpo = raw.cuerpo?.trim() || '';
	const tag = raw.tag?.trim() || null;
	const foto = raw.foto?.trim() || null;
	const regla = raw.regla_resolucion?.trim() || 'expira';
	if (!['consenso', 'claim', 'expira', 'fija'].includes(regla)) {
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'regla_resolucion: vale consenso, claim, expira o fija'
		});
	}
	if ((raw.lat != null) !== (raw.lng != null))
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'lat y lng van juntos o no van'
		});
	const catFilas = await orm()
		.select({ id: categorias.id })
		.from(categorias)
		.where(and(eq(categorias.slug, categoria), eq(categorias.active, true)))
		.limit(1);
	const cat = catFilas[0];
	if (!cat)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoría desconocida' });
	validarItems(
		(raw.items ?? []) as Array<{ kind: string; data: unknown }>,
		await esquemaDe(categoria)
	);
	const estilo = JSON.stringify(normalizarEstilo(raw.estilo ?? null));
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
		zone = decidirZona(null, raw.lat, raw.lng, polys);
	}
	if (categoria === 'venta_oferta') {
		if (!foto)
			throw new HTTPException(400, { message: 'Datos inválidos: ' + 'la venta pide foto' });
		if (!zone)
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + 'la venta pide zona verificada o escrita'
			});
	}
	const ins = await orm()
		.insert(postas)
		.values({
			authorId: userId,
			categoriaId: cat.id,
			titulo,
			cuerpo,
			tag,
			foto,
			zone,
			lat: raw.lat ?? null,
			lng: raw.lng ?? null,
			reglaResolucion: regla,
			expiresAt: regla === 'fija' ? null : sql`now() + interval '30 days'`,
			estilo: sql`(${estilo}::TEXT)::JSONB`
		} as never)
		.returning({ id: postas.id });
	const fila = ins[0];
	if (!fila) throw new HTTPException(500, { message: 'Error interno del servidor' });
	for (let i = 0; i < (raw.items ?? []).length; i++) {
		const it = raw.items![i]!;
		await orm().insert(postaItems).values({
			postaId: fila.id,
			kind: it.kind,
			label: it.label ?? null,
			data: sql`(${JSON.stringify(it.data ?? {})}::TEXT)::JSONB`,
			position: i + 1
		} as never);
	}
	log('info', 'posta creada', { postaId: fila.id });
	difundir('creada', { id: fila.id, actor: await usernameDe(userId) });
	const activa = await postaActivaPorId(fila.id);
	if (!activa) throw new HTTPException(404, { message: 'No encontrado' });
	return postaJson(activa);
}

/** Lista activa paginada (espejo exacto de la vista, ordenada por creada desc). */
export async function listarActivas(
	limit: number,
	offset: number
): Promise<{ filas: PostaRow[]; total: string }> {
	const filas = await baseFeed()
		.where(vigente())
		.orderBy(sql`"postas"."created_at" DESC`)
		.limit(limit)
		.offset(offset);
	const conteo = await orm().select({ total: sql<string>`COUNT(*)`.as('total') }).from(postas).where(vigente());
	return {
		filas: (filas as Record<string, unknown>[]).map(normalizarFila),
		total: String(conteo[0]?.total ?? '0')
	};
}

/** Items de una posta ordenados por posición, con data parseada. */
export async function itemsDe(postaId: string): Promise<Record<string, unknown>[]> {
	const filas = await orm()
		.select({
			kind: postaItems.kind,
			label: postaItems.label,
			data: sql<string>`${postaItems.data}::TEXT`.as('data'),
			position: postaItems.position
		})
		.from(postaItems)
		.where(eq(postaItems.postaId, postaId))
		.orderBy(asc(postaItems.position));
	return filas.map((it) => ({ ...it, data: JSON.parse(it.data) }));
}
