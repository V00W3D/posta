// TYPE: Functional
// ROLE: Create and edit.
// RESPONSIBILITY: Núcleos crear/editar/borrar/resolver (la validación vive en post-validation.ts).
// MAIN OPERATION: createPostRow, editPost, deletePostRow, resolvePostRow.

import { and, asc, eq, gt, isNull, like, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { POST_LIMITS } from '../../../contracts/index.ts';
import { audioUrls, hasContent, imageUrls, Doc } from '../../../contracts/doc.ts';
import { categories, postItems, postOcultos, posts } from '../../../schema/posts.ts';
import { groups } from '../../../schema/groups.ts';
import { postInteractions } from '../../../schema/social.ts';
import { activePostById, itemsOf, postDetailById, postJson } from './feed-rows.ts';
import { templateSchemaOf } from './templates.ts';
import { normalizeStyle } from './style.ts';
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { validateItems, coerceBoolean, CreatePostRaw, validatePricePlace, validateVisibility, resolveOcultos } from './post-validation.ts';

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
	// Sin propiedades: la categoría la define el modo del composer (interna).
	const categoria = (raw.categoria ?? '').trim();
	if (!categoria)
		throw new HTTPException(400, { message: 'Datos inválidos: categoria: la categoría es obligatoria', cause: { field: 'categoria' } });
	const doc = raw.doc;
	if (!hasContent(doc) && audioUrls(doc).length === 0)
		throw new HTTPException(400, { message: 'Datos inválidos: doc: la posta está vacía', cause: { field: 'doc' } });
	const tag = raw.tag?.trim() || null;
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
		const { groupIdBySlug } = await import('../groups/group-crud.ts');
		const { canActAs } = await import('../groups/group-membership.ts');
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
		if (imageUrls(doc).length === 0)
			throw new HTTPException(400, { message: 'Datos inválidos: doc: la venta pide al menos 1 foto', cause: { field: 'doc' } });
	}
	// Personalizada: excluidos por username (seguidos del autor, máx 50).
	const ocultoIds = await resolveOcultos(userId, (raw as unknown as Record<string, unknown>).ocultos);
	const ins = await orm().transaction(async (tx) => {
		const head = await tx
			.insert(posts)
			.values({
				authorId: userId,
				groupId,
				categoryId: category.id,
				doc: sql`${JSON.stringify(doc)}::JSONB`,
				tag,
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
		for (const uid of ocultoIds) {
			await tx.insert(postOcultos).values({ postId: fid, userId: uid } as never);
		}
		return head;
	});
	const row = ins[0];
	if (!row) throw new HTTPException(500, { message: 'Error interno del servidor' });
	log.info(JSON.stringify({ evento: 'posta creada', ...{ postId: (row as { id: string }).id } }));
	// MED-01: cada foto con id propio se marca usada (INFRA-02 no la purga).
	for (const photo of imageUrls(doc)) {
		const { markMediaUsage, ownMediaId } = await import('../media/common.ts');
		const mid = ownMediaId(photo);
		if (mid) await markMediaUsage(mid, `posta:${(row as { id: string }).id}`);
	}
	const active = await activePostById((row as { id: string }).id);
	if (!active) throw new HTTPException(404, { message: 'No encontrado' });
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
		categoria?: string;
		doc?: Doc;
		tag?: string | null;
		precio?: string | null;
		lugar?: string | null;
		flex_price?: unknown;
		disponible?: unknown;
		visibilidad?: unknown;
		estilo?: unknown;
		ocultos?: unknown;
	}
): Promise<Record<string, unknown>> => {
	const keys = [
		'categoria',
		'doc',
		'tag',
		'precio',
		'lugar',
		'flex_price',
		'disponible',
		'visibilidad',
		'estilo',
		'ocultos'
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
	if (raw.doc !== undefined) {
		if (!hasContent(raw.doc) && audioUrls(raw.doc).length === 0)
			throw new HTTPException(400, { message: 'Datos inválidos: doc: la posta está vacía', cause: { field: 'doc' } });
		cambios['doc'] = sql`${JSON.stringify(raw.doc)}::JSONB`;
	}
	if (raw.tag !== undefined) cambios['tag'] = raw.tag?.trim() || null;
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
		const { postInteractions } = await import('../../../schema/social.ts');
		const { posts: tablaPostas } = await import('../../../schema/posts.ts');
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
		const { postInteractions: inter } = await import('../../../schema/social.ts');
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


