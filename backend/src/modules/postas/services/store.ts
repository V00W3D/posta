// TYPE: Functional
// ROLE: Persistencia y núcleo del alta de postas (Drizzle relacional + reglas sin HTTP).
// RESPONSIBILITY: Mapear filas a feed, validar items con esquemas compartidos (FUND-02) e insertar la posta con eventos.
// MAIN OPERATION: crearPosta valida e inserta (la usa POST /postas).

import { log } from '../../../config/logger.ts';
import { and, asc, desc, eq, isNotNull, isNull, or, gt, inArray, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { HTTPException } from 'hono/http-exception';
import { decidirZona } from './zona.ts';
import { normalizarEstilo } from './estilo.ts';
import { LatSchema, LngSchema, FotoUrlSchema, MONEDAS, POSTA_LIMITS } from 'posta-shared';
import * as v from 'valibot';
import { categorias, plantillas, postaInteracciones, postaItems, postaMensajes, postas, users, zones, grupos } from '../../../schema.ts';
import { TIPO_GUARDADO } from './interacciones.ts';

export const COLUMNAS =
	'id, author_id, author_username, categoria, titulo, cuerpo, tag, foto, lat, lng, zone, regla_resolucion, resolved, estilo, vistas, created_at, updated_at, expires_at, precio, lugar, flex_price, disponible, categoria_accent, categoria_icon';

export interface PostaRow {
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
function columnasFeed() {
	return {
		id: postas.id,
		author_id: postas.authorId,
		author_username: users.username,
		author_tipo_cuenta: users.tipoCuenta,
		grupo_id: postas.grupoId,
		grupo_slug: grupos.slug,
		grupo_nombre: grupos.nombre,
		categoria: categorias.slug,
		titulo: postas.titulo,
		cuerpo: postas.cuerpo,
		tag: postas.tag,
		foto: postas.foto,
		lat: postas.lat,
		lng: postas.lng,
		zone: postas.zone,
		regla_resolucion: postas.reglaResolucion,
		resolved: postas.resolved,
		resolved_by: postas.resolvedBy,
		estilo: sql<string>`${postas.estilo}::TEXT`.as('estilo'),
		vistas: postas.vistas,
		created_at: postas.createdAt,
		updated_at: postas.updatedAt,
		expires_at: postas.expiresAt,
		precio: postas.precio,
		lugar: postas.lugar,
		flex_price: postas.flexPrice,
		disponible: postas.disponible,
		visibilidad: postas.visibilidad,
		autor_visibilidad: users.visibilidad,
		grupo_visibilidad: grupos.visibilidad,
		categoria_accent: categorias.accentHex,
		categoria_icon: categorias.icon
	};
}

function baseFeed() {
	return orm()
		.select(columnasFeed())
		.from(postas)
		.innerJoin(users, eq(users.id, postas.authorId))
		.innerJoin(categorias, eq(categorias.id, postas.categoriaId))
		.leftJoin(grupos, eq(grupos.id, postas.grupoId));
}

/** Base del feed para reusar en joins extra (guardados). */
export function baseFeedFilas() {
	return baseFeed();
}

/** Normalizar fila para reusar fuera del store. */
export function normalizarFilaExport(r: Record<string, unknown>): PostaRow {
	return normalizarFila(r);
}

/** Filtro de vigencia del feed activo (no borrada, no resuelta, no vencida, autor activo).
 * AUTH-12: las postas de cuentas dadas de baja no se muestran (el perfil ya da 404).
 * GRUP-03: las postas de grupos dados de baja no se muestran (baseFeed hace leftJoin de grupos).
 * MOD-02: tampoco las de cuentas suspendidas con plazo vigente (la caja sigue, sin contenido). */
export function vigente() {
	return and(
		eq(postas.deleted, false),
		eq(postas.resolved, false),
		eq(users.deleted, false),
		sql`("postas"."grupo_id" IS NULL OR "grupos"."deleted" = false)`,
		sql`("users"."suspendido_hasta" IS NULL OR "users"."suspendido_hasta" <= now())`,
		or(isNull(postas.expiresAt), gt(postas.expiresAt, sql`now()`))
	);
}

function normalizarFila(r: Record<string, unknown>): PostaRow {
	const o = r as Record<string, unknown> & {
		created_at: unknown;
		expires_at: unknown;
		estilo: unknown;
		vistas: unknown;
	};
	return {
		...(r as unknown as PostaRow),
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
export async function postaActivaPorId(id: string): Promise<PostaRow | null> {
	const filas = await baseFeed().where(and(vigente(), eq(postas.id, id))).limit(1);
	return filas[0] ? normalizarFila(filas[0] as Record<string, unknown>) : null;
}

/** Detalle sin filtro de resuelta (vigente aunque resuelta; autor activo: AUTH-12; grupo vigente: GRUP-03). */
export async function postaDetallePorId(id: string): Promise<PostaRow | null> {
	const filas = await baseFeed()
		.where(
			and(
				eq(postas.id, id),
				eq(postas.deleted, false),
				eq(users.deleted, false),
				sql`("postas"."grupo_id" IS NULL OR "grupos"."deleted" = false)`,
				sql`("users"."suspendido_hasta" IS NULL OR "users"."suspendido_hasta" <= now())`,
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
		tipo_cuenta: (r as PostaRow).author_tipo_cuenta ?? 'persona',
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
		resolved_by: (r as PostaRow).resolved_by ?? null,
		estilo,
		vistas: r.vistas,
		created_at: r.created_at,
		updated_at: r.updated_at,
		editada: r.updated_at > r.created_at,
		expires_at: r.expires_at,
		precio: (r as PostaRow).precio ?? null,
		lugar: (r as PostaRow).lugar ?? null,
		flex_price: (r as PostaRow).flex_price ?? false,
		disponible: (r as PostaRow).disponible ?? true,
		categoria_accent: (r as PostaRow).categoria_accent ?? '',
		categoria_icon: (r as PostaRow).categoria_icon ?? '',
		items
	};
}

const ITEM_KINDS = ['location', 'date', 'url', 'image', 'attribute'];

// Falla 400 con el campo puntual (items[i].data.campo) para que el
// formulario marque el renglón exacto. Usa los esquemas compartidos
// (FUND-02): Lat/Lng/FotoUrl de posta-shared, no rangos a mano.
function campo(i: number, sub: string, motivo: string): never {
	throw new HTTPException(400, {
		message: 'Datos inválidos: ' + `items[${i}].data.${sub}: ${motivo}`,
		cause: { field: `items[${i}].data.${sub}` }
	});
}

function esHttpValida(url: string): boolean {
	const r = v.safeParse(FotoUrlSchema, url);
	return r.success;
}

export function validarItems(
	items: Array<{ kind: string; data: unknown }>,
	esquema: Array<{ kind: string; key: string; required: boolean }>,
	categoria?: string
): void {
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
				campo(i, 'value', 'valor requerido');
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
				if (!(MONEDAS as readonly string[]).includes(val))
					campo(i, 'value', `la moneda vale ${(MONEDAS as readonly string[]).join(', ')}`);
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
			if (!esHttpValida((d['url'] as string).trim()))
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

// Coerce estricta a boolean: true/false, "true"/"1" y 1; resto es 400.
export function coerceBool(nombre: string, v: unknown): boolean {
	if (v === true || v === 'true' || v === '1' || v === 1) return true;
	if (v === false || v === 'false' || v === '0' || v === 0) return false;
	throw new HTTPException(400, {
		message: 'Datos inválidos: ' + `${nombre} vale true o false`,
		cause: { field: nombre }
	});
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
function validarPrecioLugar(nombre: string, v: unknown): string | null {
	if (v === undefined || v === null) return null;
	const t = String(v).trim();
	if (!t) return null;
	if (t.length > POSTA_LIMITS.titulo.max)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${nombre} mide 1 a 120 caracteres`, cause: { field: nombre } });
	return t;
}

// Niveles PRIV-01 (única lista: el predicado y los servicios la usan, nadie la copia).
export const VISIBILIDADES = ['publica', 'seguidores', 'cercanos', 'grupo', 'solo_yo'] as const;

// Propósito: validar el nivel al crear/editar; si falla, 400 con campo.
// PRIV-02 no existe: sin ajustes → default publica (comentario, no lectura).
export function validarVisibilidad(v: unknown): string {
	const s = typeof v === 'string' ? v.trim() : '';
	if (!(VISIBILIDADES as readonly string[]).includes(s))
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: vale publica, seguidores, cercanos, grupo o solo_yo', cause: { field: 'visibilidad' } });
	return s;
}

// Núcleo del alta (sin HTTP): valida, inserta, difunde creada y devuelve la posta en formato feed.
// PRIV-02: visibilidad ausente = publica (lo define PRIV-03; sin lectura de ajustes).
// La usa POST /postas (con idempotencia y Location afuera).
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
		.select({ id: categorias.id })
		.from(categorias)
		.where(and(eq(categorias.slug, categoria), eq(categorias.active, true)))
		.limit(1);
	const cat = catFilas[0];
	if (!cat)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'categoria: categoría desconocida', cause: { field: 'categoria' } });
	// GRUP-03: autoría en nombre del grupo. PRIV-01 inexistente: sin filtro extra (comentario).
	let grupoId: string | null = null;
	const grupoSlug = (raw.grupo_slug ?? '').toString().trim() || (raw.grupo_id ?? '').toString().trim() ? ((raw.grupo_slug ?? raw.grupo_id ?? '') as string).trim() : '';
	if (grupoSlug) {
		const { grupoIdPorSlug } = await import('../../grupos/service.ts');
		const { puedeActuarComo } = await import('../../grupos/miembros.ts');
		const { usuarioEsAdmin } = await import('../../../api/middleware/auth.ts');
		const gid = /^[0-9a-f-]{36}$/i.test(grupoSlug) ? grupoSlug : await grupoIdPorSlug(grupoSlug);
		if (!gid) throw new HTTPException(404, { message: 'No encontrado' });
		const esAdmin = await usuarioEsAdmin(userId).catch(() => false);
		if (!(await puedeActuarComo(userId, gid, 'publicar', esAdmin)))
			throw new HTTPException(403, { message: 'Prohibido' });
		grupoId = gid;
	}
	validarItems(
		(raw.items ?? []) as Array<{ kind: string; data: unknown }>,
		await esquemaDe(categoria),
		categoria
	);
	const estilo = JSON.stringify(normalizarEstilo(raw.estilo ?? null));
	const precio = validarPrecioLugar('precio', raw.precio);
	const lugar = validarPrecioLugar('lugar', raw.lugar);
	const flexPrice = raw.flex_price === undefined ? false : coerceBool('flex_price', raw.flex_price);
	const disponible = raw.disponible === undefined ? true : coerceBool('disponible', raw.disponible);
// PRIV-04: visibilidad ausente = ajuste visibilidad_default (default publica).
	const visRaw = (raw as unknown as Record<string, unknown>).visibilidad;
	let visibilidad: string;
	if (visRaw === undefined) {
		let defecto = 'publica';
		try {
			const { leerAjustes } = await import('../../../api/modules/auth/settings.ts');
			defecto = (await leerAjustes(userId)).visibilidad_default ?? 'publica';
		} catch { /* sin ajustes = publica */ }
		visibilidad = validarVisibilidad(defecto);
	} else visibilidad = validarVisibilidad(visRaw);
	// PRIV-03: grupo exige pertenecer a un grupo (grupo_id presente); si no, 400.
	const { isGroupPost } = await import('../../../api/visibility.ts');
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
		zone = decidirZona(null, raw.lat, raw.lng, polys);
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
			.insert(postas)
			.values({
				authorId: userId,
				grupoId: grupoId,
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
				precio,
				lugar,
				flexPrice,
				disponible,
				visibilidad,
				estilo: sql`(${estilo}::TEXT)::JSONB`
			} as never)
			.returning({ id: postas.id });
		const fid = head[0]?.id as string | undefined;
		if (!fid) throw new HTTPException(500, { message: 'Error interno del servidor' });
		const lista = raw.items ?? [];
		for (let i = 0; i < lista.length; i++) {
			const it = lista[i]!;
			await tx.insert(postaItems).values({
				postaId: fid,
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
		const m = /^https?:\/\/[^/]+(\/medios\/[0-9a-f-]{36})/i.exec(foto) ?? /^(\/medios\/[0-9a-f-]{36})/i.exec(foto);
		if (m) {
			const { marcarUsoMedio } = await import('../../medios/service.ts');
			await marcarUsoMedio(m[1].split('?')[0].split('/').pop()!, `posta:${(fila as { id: string }).id}`);
		}
	}
	const activa = await postaActivaPorId((fila as { id: string }).id);
	if (!activa) throw new HTTPException(404, { message: 'No encontrado' });
	return { ...postaJson(activa, await itemsDe((fila as { id: string }).id)), adhesiones: {}, mis_adhesiones: [], guardada: false };
}

/** Lista activa paginada (ordenada por creada desc). POST-20: delega en
 * buscarPostas, única consulta de listado (sin consulta propia). */
export async function listarActivas(
	limit: number,
	offset: number
): Promise<{ filas: PostaRow[]; total: string }> {
	const { buscarPostas } = await import('./buscar.ts');
	const { filas, total } = await buscarPostas({}, null, limit, offset);
	return { filas: filas as unknown as PostaRow[], total };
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

/** Feed global paginado: solo vigentes (sin borrada, resuelta ni vencida). */
// Si zona viene no vacía filtra por postas.zone exacto; si categorias trae
// slugs (coma-separados) filtra por categoria. Delega en buscarPostas (POST-09).
export async function listarFeed(
	limit: number,
	offset: number,
	zona?: string | null,
	categoriaSlugs?: string[]
): Promise<{ filas: PostaRow[]; total: string }> {
	const { buscarPostas } = await import('./buscar.ts');
	const { filas, total } = await buscarPostas(
		{ zona: zona ?? null, categorias: categoriaSlugs ?? [] },
		null,
		limit,
		offset
	);
	return { filas: filas as unknown as PostaRow[], total };
}

// Extras del feed por lote (sin N+1): n_mensajes, ultimos_mensajes (máx 2 asc) y n_guardados.
export async function extrasDelFeed(ids: string[]): Promise<Record<string, Record<string, unknown>>> {
	const out: Record<string, Record<string, unknown>> = {};
	for (const id of ids) out[id] = { n_mensajes: 0, ultimos_mensajes: [], n_guardados: 0 };
	if (!ids.length) return out;
	const conteos = await orm()
		.select({ postaId: postaMensajes.contextoId, total: sql<string>`COUNT(*)`.as('total') })
		.from(postaMensajes)
		.where(inArray(postaMensajes.contextoId, ids))
		.groupBy(postaMensajes.contextoId);
	for (const c of conteos) out[c.postaId]!.n_mensajes = Number(c.total);
	const msgs = await orm()
		.select({
			postaId: postaMensajes.contextoId,
			cuerpo: postaMensajes.cuerpo,
			createdAt: postaMensajes.createdAt,
			authorUsername: users.username
		})
		.from(postaMensajes)
		.innerJoin(users, eq(users.id, postaMensajes.authorId))
		.where(inArray(postaMensajes.contextoId, ids))
		.orderBy(desc(postaMensajes.createdAt))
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
		.select({ postaId: postaInteracciones.postaId, total: sql<string>`COUNT(*)`.as('total') })
		.from(postaInteracciones)
		.where(and(inArray(postaInteracciones.postaId, ids), eq(postaInteracciones.tipo, TIPO_GUARDADO)))
		.groupBy(postaInteracciones.postaId);
	for (const g of guards) out[g.postaId]!.n_guardados = Number(g.total);
	return out;
}
