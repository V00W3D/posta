// TYPE: Functional
// ROLE: Escritura de postas: crear, editar, archivar y resolver.
import { groupKey, notify } from '../../../api/modules/social/index.ts';
import { log } from '../../../api/telemetry.ts';
import { isCanal } from '../../../contracts/canales.ts';
import { Doc, audioUrls, extractText, hasContent, imageUrls, offerText } from '../../../contracts/doc.ts';
import { POST_LIMITS } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import type { Db } from '../../../db.ts';
import { postItems, postOcultos, posts } from '../../../schema/posts.ts';
import { postInteractions } from '../../../schema/social.ts';
import { siteAdmin } from '../../authz.ts';
import { isGroupPost } from '../../visibility.ts';
import { anunciar } from '../events/socket.ts';
import { fetchSettings } from '../auth/settings.ts';
import { groupIdBySlug } from '../groups/boards.ts';
import { canActAs } from '../groups/members.ts';
import { markMediaUsage, ownMediaId } from '../media/files.ts';
import { enqueue } from '../../jobs/queue.ts';
import { activePostById, itemsOf, postDetailById, postJson } from './feed-rows.ts';
import { suggestOperation } from './tagger.ts';
import { normalizeStyle, requireAuthorOrGroupRole } from './base.ts';
import { coerceBoolean, type CreatePostRaw, resolveOcultos, validateItems, validatePricePlace, validateVisibility } from './post-validation.ts';
import { and, asc, eq, gt, isNull, like, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { or404 } from '../../errors.ts';

// ── post-write.ts:  Create and edit. ──
/**
 * Núcleo del alta: valida, inserta, difunde creada y devuelve la posta en formato feed.
 * @param userId Autor.
 * @param raw Entrada cruda del alta.
 * @returns Posta creada en formato feed.
 * @throws HTTPException 400 si los datos no cumplen.
 */
/**
 * Completa el mercado inferido: si la posta es mercado y no trae operación,
 * la IA la infiere del texto; si no trae moneda, va ARS. Idempotente:
 * lo presente no se pisa. Nunca lanza (el job igual termina).
 */
/** Símbolo exportado `fillMarket`. */
export const fillMarket = async (postId: string, text: string, external?: Db | Omit<Db, 'transaction'>): Promise<void> => {
	const db = external ?? orm();
	try {
		const head = await db.select({ canal: posts.canal }).from(posts).where(eq(posts.id, postId)).limit(1);
		if (head[0]?.canal !== 'mercado') return;
		const rows = await db.select({ data: postItems.data }).from(postItems).where(eq(postItems.postaId, postId));
		const keys = new Set(rows.map((r) => String((r.data as { key?: unknown })?.key ?? '')));
		const position = rows.length + 1;
		if (!keys.has('moneda'))
			await db.insert(postItems).values({ postaId: postId, kind: 'attribute', data: { key: 'moneda', value: 'ARS' }, position } as never);
		if (!keys.has('operacion')) {
			const op = await suggestOperation(text);
			await db.insert(postItems).values({ postaId: postId, kind: 'attribute', data: { key: 'operacion', value: op }, position: position + 1 } as never);
		}
	} catch { /* el mercado incompleto no frena la cola */ }
};

/** Símbolo exportado `createPostRow`. */
export const createPostRow = async (
	userId: string,
	raw: CreatePostRaw
): Promise<Record<string, unknown>> => {
	// Sin propiedades: el canal lo elige el autor en Publicar (default global).
	const canal = (raw.canal ?? (raw as unknown as Record<string, unknown>).categoria ?? 'global').toString().trim() || 'global';
	if (!isCanal(canal))
		throw new HTTPException(400, { message: 'Datos inválidos: canal: canal desconocido', cause: { field: 'canal' } });
	if (canal === 'sistema' && !(await siteAdmin(userId)))
		throw new HTTPException(403, { message: 'Sin permiso' });
	const doc = raw.doc;
	if (!hasContent(doc) && audioUrls(doc).length === 0)
		throw new HTTPException(400, { message: 'Datos inválidos: doc: la publicación está vacía', cause: { field: 'doc' } });
	const tag = raw.tag?.trim() || null;
	const regla = raw.regla_resolucion?.trim() || (canal === 'mercado' ? 'claim' : 'expira');
	if (!['consenso', 'claim', 'expira', 'fija'].includes(regla)) {
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'regla_resolucion: vale consenso, claim, expira o fija',
			cause: { field: 'regla_resolucion' }
		});
	}
	// GRUP-03: autoría en nombre del grupo. PRIV-01 inexistente: sin filtro extra (comentario).
	let groupId: string | null = null;
	const groupSlug = (raw.grupo_slug ?? '').toString().trim() || (raw.grupo_id ?? '').toString().trim() ? ((raw.grupo_slug ?? raw.grupo_id ?? '') as string).trim() : '';
	if (groupSlug) {
		const gid = or404(/^[0-9a-f-]{36}$/i.test(groupSlug) ? groupSlug : await groupIdBySlug(groupSlug));
		const isAdmin = await siteAdmin(userId);
		if (!(await canActAs(userId, gid, 'publicar', isAdmin)))
			throw new HTTPException(403, { message: 'Sin permiso' });
		groupId = gid;
	}
	validateItems((raw.items ?? []) as Array<{ kind: string; data: unknown }>);
	const estilo = JSON.stringify(normalizeStyle(raw.estilo ?? null));
	// El composer manda precio/lugar dentro de `items` (plantilla del canal);
	// si no vienen arriba se derivan del ítem con igual `key`.
	const itemVal = (key: string): unknown => {
		for (const it of (raw.items ?? []) as Array<{ data?: unknown }>) {
			const d = it.data as Record<string, unknown> | null | undefined;
			if (d && d['key'] === key && d['value'] !== undefined) return d['value'];
		}
		return undefined;
	};
	// Renglones fecha guardan el inicio en `start`, no en `value`.
	const itemStart = (key: string): string | null => {
		for (const it of (raw.items ?? []) as Array<{ data?: unknown }>) {
			const d = it.data as Record<string, unknown> | null | undefined;
			if (d && d['key'] === key && typeof d['start'] === 'string' && d['start'].trim())
				return d['start'].trim();
		}
		return null;
	};
	const precio = validatePricePlace('precio', raw.precio ?? itemVal('precio'));
	// Mercado no trae `lugar`: trae pais+provincia y se combinan para
	// filtrar por zona sin guardar ubicación real de nadie.
	const zone = [itemVal('provincia'), itemVal('pais')]
		.map((v) => String(v ?? '').trim())
		.filter(Boolean)
		.join(', ');
	const lugar = validatePricePlace('lugar', raw.lugar ?? itemVal('lugar') ?? (zone || undefined));
	const flexPrice = raw.flex_price === undefined ? false : coerceBoolean('flex_price', raw.flex_price);
	const disponible = raw.disponible === undefined ? true : coerceBoolean('disponible', raw.disponible);
// PRIV-04: visibilidad ausente = ajuste visibilidad_default (default publica).
	const visRaw = (raw as unknown as Record<string, unknown>).visibilidad;
	let visibilidad: string;
	if (visRaw === undefined) {
		let defecto = 'publica';
		try {
			defecto = (await fetchSettings(userId)).visibilidad_default ?? 'publica';
		} catch { /* sin ajustes = publica */ }
		visibilidad = validateVisibility(defecto);
	} else visibilidad = validateVisibility(visRaw);
	// PRIV-03: grupo exige pertenecer a un grupo (grupo_id presente); si no, 400.
	if (isGroupPost(visibilidad) && !groupId)
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: grupo pide publicar en un grupo', cause: { field: 'visibilidad' } });
	if (canal === 'mercado') {
		if (imageUrls(doc).length === 0)
			throw new HTTPException(400, { message: 'Datos inválidos: doc: el mercado pide al menos 1 foto', cause: { field: 'doc' } });
	}
	// AUD-eventos: solo eventos aceptan modo (publico|privado); resto lo ignora.
	let eventMode = 'publico';
	const modeRaw = (raw as unknown as Record<string, unknown>).modo_evento;
	if (canal === 'eventos' && typeof modeRaw === 'string') {
		if (modeRaw !== 'publico' && modeRaw !== 'privado')
			throw new HTTPException(400, { message: 'Datos inválidos: modo_evento: publico o privado', cause: { field: 'modo_evento' } });
		eventMode = modeRaw;
	}
	// Fecha del evento: solo eventos; ISO válida. Sin restricción de pasado (vale
	// publicar la crónica de algo que ya pasó). Se deriva del ítem fecha de la
	// plantilla si no viene explícita (compatibilidad con composer actual).
	let eventDate: Date | null = null;
	const dateRaw = (raw as unknown as Record<string, unknown>).fecha_evento;
	const dateStr =
		typeof dateRaw === 'string' && dateRaw.trim() ? dateRaw.trim() : itemStart('fecha');
	if (canal === 'eventos' && dateStr) {
		const d = new Date(dateStr);
		if (Number.isNaN(d.getTime()))
			throw new HTTPException(400, { message: 'Datos inválidos: fecha_evento: fecha válida', cause: { field: 'fecha_evento' } });
		eventDate = d;
	}
	// Excluidos: ajuste excluidos_default + los del post (usernames o grupos propios, máx 50).
	const asked = (raw as unknown as Record<string, unknown>).ocultos;
	if (asked !== undefined && asked !== null && !Array.isArray(asked))
		throw new HTTPException(400, { message: 'Datos inválidos: ocultos: lista de usuarios o grupos', cause: { field: 'ocultos' } });
	let defaults: string[] = [];
	try {
		defaults = (await fetchSettings(userId)).excluidos_default ?? [];
	} catch { /* sin ajustes = sin excluidos fijos */ }
	const ocultoIds = await resolveOcultos(userId, [...defaults, ...((asked as unknown[] | undefined) ?? [])]);
	const ins = await orm().transaction(async (tx) => {
		const head = await tx
			.insert(posts)
			.values({
				authorId: userId,
				groupId,
				canal,
				doc: sql`${JSON.stringify(doc)}::JSONB`,
				tag,
				resolutionRule: regla,
				expiresAt: regla === 'fija' ? null : sql`now() + interval '30 days'`,
				price: precio,
				place: lugar,
				flexPrice,
				available: disponible,
				visibility: visibilidad,
				eventMode: eventMode,
				eventDate: eventDate,
				style: sql`(${estilo}::TEXT)::JSONB`
			} as never)
			.returning({ id: posts.id });
		const fid = head[0]?.id as string | undefined;
		if (!fid) throw new HTTPException(500, { message: 'Error interno del servidor' });
		const itemList = raw.items ?? [];
		for (let i = 0; i < itemList.length; i++) {
			const it = itemList[i]!;
			await tx.insert(postItems).values({
				postaId: fid,
				kind: it.kind,
				label: it.label ?? null,
				data: sql`(${JSON.stringify(it.data ?? {})}::TEXT)::JSONB`,
				position: i + 1
			} as never);
		}
		for (const uid of ocultoIds) {
			await tx.insert(postOcultos).values({ postId: fid, userId: uid } as never);
		}
		return head;
	});
	const row = ins[0];
	if (!row) throw new HTTPException(500, { message: 'Error interno del servidor' });
	// R1: el etiquetado va a la cola durable (reintento con backoff si la IA cae).
	const postId = (row as { id: string }).id;
	const plainText = extractText(doc);
	enqueue('etiquetar', { postId, text: plainText, offer: offerText(doc) })
		.then(() => log.info(JSON.stringify({ evento: 'etiquetado encolado', ...{ postId } })))
		.catch(() => undefined);
	log.info(JSON.stringify({ evento: 'publicación creada', ...{ postId: (row as { id: string }).id } }));
	// MED-01: cada foto con id propio se marca usada (INFRA-02 no la purga).
	for (const photo of imageUrls(doc)) {
		const mid = ownMediaId(photo);
		if (mid) await markMediaUsage(mid, `posta:${(row as { id: string }).id}`);
	}
	// El feed despierta por WS (los lectores refetchean con sus filtros).
	anunciar({ type: 'posta_nueva', datos: { post_id: (row as { id: string }).id } }).catch(() => undefined);
	const active = or404(await activePostById((row as { id: string }).id));
	return { ...postJson(active, await itemsOf((row as { id: string }).id)), adhesiones: {}, mis_adhesiones: [], reacciones: {}, my_reactions: [], guardada: false };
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
		canal?: string;
		doc?: Doc;
		tag?: string | null;
		precio?: string | null;
		lugar?: string | null;
		flex_price?: unknown;
		disponible?: unknown;
		visibilidad?: unknown;
		estilo?: unknown;
		ocultos?: unknown;
		modo_evento?: unknown;
		fecha_evento?: unknown;
	}
): Promise<Record<string, unknown>> => {
	const keys = [
		'canal',
		'doc',
		'tag',
		'precio',
		'lugar',
		'flex_price',
		'disponible',
		'visibilidad',
		'estilo',
		'ocultos',
		'modo_evento',
		'fecha_evento'
	] as const;
	if (keys.every((k) => raw[k] === undefined))
		throw new HTTPException(400, { message: 'Datos inválidos: ' + 'nada para editar' });
	let canal: string | null = null;
	if (raw.canal !== undefined) {
		if (!isCanal(raw.canal.trim()))
			throw new HTTPException(400, { message: 'Datos inválidos: canal: canal desconocido', cause: { field: 'canal' } });
		if (raw.canal.trim() === 'sistema' && !(await siteAdmin(userId)))
			throw new HTTPException(403, { message: 'Sin permiso' });
		canal = raw.canal.trim();
	}
	const estiloTxt = raw.estilo === undefined ? null : JSON.stringify(normalizeStyle(raw.estilo));
	// GRUP-03: la autoría la exige el guard único (requireAuthorOrGroupRole);
	// el servicio no revalida autoría (FUND-04, POST-03).
	// Solo las claves enviadas entran al SET (COALESCE de a una, misma semántica cruda).
	const cambios: Record<string, unknown> = {};
	if (canal !== null) cambios['canal'] = canal;
	if (raw.doc !== undefined) {
		if (!hasContent(raw.doc) && audioUrls(raw.doc).length === 0)
			throw new HTTPException(400, { message: 'Datos inválidos: doc: la publicación está vacía', cause: { field: 'doc' } });
		cambios['doc'] = sql`${JSON.stringify(raw.doc)}::JSONB`;
	}
	if (raw.tag !== undefined) cambios['tag'] = raw.tag?.trim() || null;
	if (raw.precio !== undefined) cambios['price'] = text120('precio', raw.precio);
	if (raw.lugar !== undefined) cambios['place'] = text120('lugar', raw.lugar);
	if (raw.flex_price !== undefined) cambios['flexPrice'] = coerceBoolean('flex_price', raw.flex_price);
	if (raw.disponible !== undefined) cambios['available'] = coerceBoolean('disponible', raw.disponible);
	if (raw.modo_evento !== undefined) {
		const m = String(raw.modo_evento);
		if (m !== 'publico' && m !== 'privado')
			throw new HTTPException(400, { message: 'Datos inválidos: modo_evento: publico o privado', cause: { field: 'modo_evento' } });
		cambios['eventMode'] = m;
	}
	if (raw.fecha_evento !== undefined) {
		const f = String(raw.fecha_evento).trim();
		if (!f) cambios['eventDate'] = null;
		else {
			const d = new Date(f);
			if (Number.isNaN(d.getTime()))
				throw new HTTPException(400, { message: 'Datos inválidos: fecha_evento: fecha válida', cause: { field: 'fecha_evento' } });
			cambios['eventDate'] = d;
		}
	}
	// PRIV-01: cambio inmediato a lo ya publicado (el predicado lee la columna en cada consulta).
	// PRIV-03: pasar a grupo sin grupo asociado es 400 (solo se puede editar visibilidad, no el grupo).
	if (raw.visibilidad !== undefined) {
		const v = validateVisibility(raw.visibilidad);
		if (isGroupPost(v)) {
			const rows = await orm().select({ groupId: posts.groupId }).from(posts).where(and(eq(posts.id, id), eq(posts.deleted, false))).limit(1);
			if (!rows[0]?.groupId)
				throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: grupo pide publicar en un grupo', cause: { field: 'visibilidad' } });
		}
		cambios['visibility'] = v;
	}
	if (estiloTxt !== null) cambios['style'] = sql`(${estiloTxt}::TEXT)::JSONB`;
	// Personalizada: reemplaza el set completo de excluidos.
	let ocultoIds: string[] | null = null;
	if (raw.ocultos !== undefined) ocultoIds = await resolveOcultos(userId, raw.ocultos);
	cambios['updatedAt'] = sql`now()`;
	const devueltas = await orm()
		.update(posts)
		.set(cambios as never)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.returning({ id: posts.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	if (ocultoIds !== null) {
		await orm().delete(postOcultos).where(eq(postOcultos.postId, id));
		for (const uid of ocultoIds) {
			await orm().insert(postOcultos).values({ postId: id, userId: uid } as never);
		}
	}
	log.info(JSON.stringify({ evento: 'publicación editada', ...{ postId: id } }));
	const r = or404(await postDetailById(id));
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
		log.info(JSON.stringify({ evento: 'publicación borrada', ...{ postId: id } }));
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
 * @param postId Publicación resuelta.
 */
export const notifyResolved = async (postId: string): Promise<void> => {
	try {
		const p = await orm().select({ authorId: posts.authorId }).from(posts).where(eq(posts.id, postId)).limit(1);
		const autor = p[0]?.authorId ?? null;
		const rows = await orm().select({ userId: postInteractions.userId }).from(postInteractions).where(eq(postInteractions.postId, postId));
		const vistos = new Set<string>();
		for (const f of rows) {
			if (f.userId === autor || vistos.has(f.userId)) continue;
			vistos.add(f.userId);
			await notify({ destinatario: f.userId, type: 'resuelta', actor: autor, objectType: 'posta', objectId: postId, agrupaKey: groupKey('resuelta', postId) });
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
	const est = or404(rows[0]);
	if (est.resolved) {
		const r = or404(await postDetailById(id));
		return postJson(r);
	}
	if (est.reglaResolucion === 'expira')
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'la regla expira se cierra sola, no se marca'
		});
	let resolvedBy = userId;
	if (est.reglaResolucion === 'claim') {
		const adh = await orm()
			.select({ userId: postInteractions.userId })
			.from(postInteractions)
			.where(and(eq(postInteractions.postId, id), like(postInteractions.type, 'adhesion:%')))
			.orderBy(asc(postInteractions.createdAt))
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
	const r = or404(await postDetailById(id));
	await notifyResolved(id);
	return postJson(r);
}

/** Símbolo exportado `RejectedField`. */
export const RejectedField = (nombre: string) =>
	v.optional(v.pipe(v.unknown(), v.check((x) => x === undefined, `campo desconocido: ${nombre}`)));
