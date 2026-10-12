// TYPE: Functional
// ROLE: Alta y edición de postas: crear, editar, archivar y resolver.
// RESPONSIBILITY: Validación compartida, alta, edición, borrado propio y marca resuelta.
// DEFINES: ver marcadores por bloque.
import { groupKey, notify } from '../../../api/modules/social/index.ts';
import { log } from '../../../api/telemetry.ts';
import { isCanal } from '../../../contracts/canales.ts';
import { Doc, audioUrls, extractText, hasContent, imageUrls } from '../../../contracts/doc.ts';
import { CURRENCIES, CreatePostInput, EditPostInput, OPERACIONES_MERCADO, POST_LIMITS, POST_VISIBILITY_LEVELS, PhotoUrlSchema, priceIssue } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { postItems, postOcultos, posts } from '../../../schema/posts.ts';
import { links, postInteractions } from '../../../schema/social.ts';
import { siteAdmin } from '../../authz.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { isGroupPost } from '../../visibility.ts';
import { fetchSettings } from '../auth/privacy.ts';
import { groupIdBySlug } from '../groups/boards.ts';
import { canActAs } from '../groups/members.ts';
import { markMediaUsage, ownMediaId } from '../media/files.ts';
import { suggestTags } from './tagger.ts';
import { activePostById, itemsOf, postDetailById, postJson } from './reading.ts';
import { requireAuthorOrGroupRole } from './base.ts';
import { normalizeStyle } from './base.ts';
import { templateSchemaOf } from './base.ts';
import { and, asc, eq, gt, inArray, isNull, like, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── post-write.ts:  Create and edit. ──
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
		const gid = /^[0-9a-f-]{36}$/i.test(groupSlug) ? groupSlug : await groupIdBySlug(groupSlug);
		if (!gid) throw new HTTPException(404, { message: 'No encontrado' });
		const isAdmin = await siteAdmin(userId);
		if (!(await canActAs(userId, gid, 'publicar', isAdmin)))
			throw new HTTPException(403, { message: 'Sin permiso' });
		groupId = gid;
	}
	validateItems(
		(raw.items ?? []) as Array<{ kind: string; data: unknown }>,
		await templateSchemaOf(canal),
		canal
	);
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
	// TAG-05: la 7B tarda ~10s en CPU; etiqueta en fondo y la publicación sale ya.
	const postId = (row as { id: string }).id;
	const plainText = extractText(doc);
	suggestTags(plainText)
		.then((tagList) =>
			tagList.length > 0
				? orm().update(posts).set({ tags: tagList }).where(eq(posts.id, postId))
				: undefined
		)
		.then(() => log.info(JSON.stringify({ evento: 'etiquetas listas', ...{ postId } })))
		.catch(() => undefined);
	log.info(JSON.stringify({ evento: 'publicación creada', ...{ postId: (row as { id: string }).id } }));
	// MED-01: cada foto con id propio se marca usada (INFRA-02 no la purga).
	for (const photo of imageUrls(doc)) {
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
		'ocultos'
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
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	await notifyResolved(id);
	return postJson(r);
}

const RejectedField = (nombre: string) =>
	v.optional(v.pipe(v.unknown(), v.check((x) => x === undefined, `campo desconocido: ${nombre}`)));

// ── create-post.ts:  Endpoint POST /posts (publishes with the session author). ──
/**
 * Full body: the shared schema plus the backend-only extras the service
 * validates strictly (price/place/flags/group/visibility). Declared here so
 * nothing arrives through the raw-JSON back door anymore.
 * Q-04: zone/lat/lng se eliminaron; si llegan son 400 (campo desconocido).
 */


const CreatePostBody = v.object({
	...CreatePostInput.entries,
	zone: RejectedField('zone'),
	lat: RejectedField('lat'),
	lng: RejectedField('lng'),
	precio: v.optional(v.unknown()),
	lugar: v.optional(v.unknown()),
	flex_price: v.optional(v.unknown()),
	disponible: v.optional(v.unknown()),
	grupo_slug: v.optional(v.string()),
	grupo_id: v.optional(v.string()),
	visibilidad: v.optional(v.unknown())
});

/**
 * The contract removes all doubt: session write (origin + session + quota),
 * idempotent (same key + other body → 422), 201 with Location on success.
 * Business rules (sale needs photo, price shape, group permission) live in
 * the service on purpose: they need judgment, not declaration.
 */
/** Símbolo exportado `CreatePostContract`. */
export const CreatePostContract = {
	path: '/postas',
	method: 'POST',
	summary: 'Publish a posta as the session author.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('posta_crear')],
	I: [{ from: 'body', schema: CreatePostBody }],
	O: v.looseObject({ id: v.string() }),
	outcomes: {
		201: 'Creada',
	},
	examples: [
		{
			title: 'aviso simple',
			sends: { canal: 'alertas', titulo: 'Bicicleta perdida', cuerpo: 'En la plaza' },
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts.
 * Mount it with `app.route('/', createPost)`.
 */
export const createPost = defineEndpoint(CreatePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// The service owns the business rules (validated shapes, group,
	// items, transaction); the endpoint only declares the door and answers.
	// Validated body into the service raw shape: the service revalidates
	// every business rule with 400+field, so this cast only changes the type.
	const out = await createPostRow(ctx.user.userId, ctx.body as unknown as Parameters<typeof createPostRow>[1]);
	return { status: 201, body: out, headers: { Location: `/postas/${String(out['id'])}` } };
});

// ── update-post.ts:  Endpoint PATCH /posts/:id (edits the own posta). ──
/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard (foreign is 403), body validated by the shared schema.
 * Q-04: zone/lat/lng se eliminaron; si llegan son 400 (campo desconocido).
 */


const EditPostBody = v.object({
	...EditPostInput.entries,
	estado: v.optional(v.picklist(['resuelta'])),
	zone: RejectedField('zone'),
	lat: RejectedField('lat'),
	lng: RejectedField('lng')
});

/** Contrato del endpoint PATCH /postas/:id (edita la posta propia). */
export const UpdatePostContract = {
	path: '/postas/:id',
	method: 'PATCH',
	summary: 'Edit the own posta.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, requireAuthorOrGroupRole()],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: EditPostBody }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'title fix',
			sends: { titulo: 'Bici encontrada' },
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /posts/:id.
 * Mount it with `app.route('/', updatePost)`.
 */
export const updatePost = defineEndpoint(UpdatePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = { ...(ctx.body as Record<string, unknown>) };
	if (body['estado'] === 'resuelta') {
		delete body['estado'];
		return resolvePostRow(ctx.user.userId, String(ctx.params['id']));
	}
	return editPost(ctx.user.userId, String(ctx.params['id']), body);
});

// ── delete-post.ts:  Endpoint DELETE /posts/:id (archives the own posta, soft delete). ──
/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard, soft delete answering 200 idempotent (retry also 200).
 */
export const DeletePostContract = {
	path: '/postas/:id',
	method: 'DELETE',
	summary: 'Archive the own posta.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, requireAuthorOrGroupRole()],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Archivada' },
	examples: [{ title: 'archive mine', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /posts/:id.
 * Mount it with `app.route('/', deletePost)`.
 */
export const deletePost = defineEndpoint(DeletePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await deletePostRow(ctx.user.userId, String(ctx.params['id']));
	return { status: 204 };
});

// ── post-validation.ts:  Validación de alta/edición de postas. ──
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
 * @param canal Canal (mercado exige precio, moneda, operación y foto).
 * @throws HTTPException 400 si algo no cumple.
 */
/** Símbolo exportado `validateItems`. */
export const validateItems = (
	items: Array<{ kind: string; data: unknown }>,
	esquema: Array<{ kind: string; key: string; required: boolean }>,
	canal?: string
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
				const issue = priceIssue(val);
				if (issue === 'format') campo(i, 'value', 'el precio es decimal positivo de hasta 2 decimales');
				else if (issue === 'range') campo(i, 'value', 'el precio debe ser un número mayor a 0');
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
		// Todo renglón obligatorio se exige por kind+key (precio, zona, fecha:
		// basta cualquier atributo ya no vale, la clave tiene que estar).
		const tiene = items.some(
			(it) =>
				it.kind === req.kind &&
				((it.data as Record<string, unknown> | null)?.['key'] as string)?.trim?.() === req.key
		);
		if (!tiene) {
			throw new HTTPException(400, {
				message: 'Datos inválidos: ' + `items: falta el renglón obligatorio ${req.key} (${req.kind})`,
				cause: { field: 'items' }
			});
		}
	}
	if (canal === 'mercado') {
		const attrs = new Map(
			items
				.filter((it) => it.kind === 'attribute')
				.map((it) => {
					const d = (it.data as Record<string, unknown>) ?? {};
					return [String(d['key'] ?? '').trim(), String(d['value'] ?? '').trim()];
				})
		);
		if (!attrs.has('precio'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: el mercado pide el renglón precio',
				cause: { field: 'items' }
			});
		if (!attrs.has('moneda'))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: el mercado pide el renglón moneda',
				cause: { field: 'items' }
			});
		const op = attrs.get('operacion') ?? '';
		if (!(OPERACIONES_MERCADO as readonly string[]).includes(op))
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: la operación vale compra, venta, permuta, servicio o trabajo',
				cause: { field: 'items' }
			});
		const tieneFoto = items.some((it) => it.kind === 'image');
		if (!tieneFoto)
			throw new HTTPException(400, {
				message: 'Datos inválidos: items: el mercado pide una foto',
				cause: { field: 'items' }
			});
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
	canal?: string;
	doc: Doc;
	tag?: string | null;
	regla_resolucion?: string | null;
	precio?: string | null;
	lugar?: string | null;
	flex_price?: unknown;
	disponible?: unknown;
	items?: Array<{ kind: string; label?: string; data: unknown }>;
	estilo?: unknown;
	grupo_slug?: string | null;
	grupo_id?: string | null;
	ocultos?: unknown;
}

// Texto libre 1–120 para precio/lugar; null/vacío lo borra.
/** Símbolo exportado `validatePricePlace`. */
export const validatePricePlace = (nombre: string, v: unknown): string | null => {
	if (v === undefined || v === null) return null;
	const t = String(v).trim();
	if (!t) return null;
	if (t.length > POST_LIMITS.title.max)
		throw new HTTPException(400, { message: 'Datos inválidos: ' + `${ nombre} debe medir 1 a 120 caracteres`, cause: { field: nombre } });
	return t;
}

// Niveles PRIV-01 (única lista: vive en contracts/post.ts, nadie la copia).
/**
 * Niveles de visibilidad de postas (lista única de PRIV-01).
 */
export const VISIBILIDADES = POST_VISIBILITY_LEVELS;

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
		throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: vale publica, seguidores, cercanos, grupo, personalizada, solo_yo, amigos, mejores o pareja', cause: { field: 'visibilidad' } });
	return s;
}

/** Vínculos que cuentan como relación explícita para excluir (cualquier estado). */
const LINK_TYPES = ['sigue', 'cercano', 'amistad', 'mejor', 'pareja'] as const;

/**
 * Resuelve excluidos a ids (usernames con vínculo o slugs de grupos propios).
 * @param authorId Autor. @param raw Usernames y/o slugs de grupo.
 */
export const resolveOcultos = async (authorId: string, raw: unknown): Promise<string[]> => {
	if (raw === undefined || raw === null) return [];
	if (!Array.isArray(raw)) throw new HTTPException(400, { message: 'Datos inválidos: ocultos: lista de usuarios o grupos', cause: { field: 'ocultos' } });
	const names = [...new Set(raw.map((u) => String(u).trim().toLowerCase().replace(/^@+/, '')).filter(Boolean))];
	if (names.length === 0) return [];
	if (names.length > POST_LIMITS.ocultos.max) throw new HTTPException(400, { message: 'Datos inválidos: ocultos: como máximo 50', cause: { field: 'ocultos' } });
	const found = await orm()
		.select({ id: users.id, username: users.username })
		.from(users)
		.where(and(inArray(sql`lower(${users.username})`, names), eq(users.deleted, false)));
	const byName = new Map(found.map((u) => [u.username.toLowerCase(), u.id]));
	const remaining = names.filter((n) => !byName.has(n));
	const bySlug = new Map<string, string>();
	if (remaining.length > 0) {
		const mine = await orm()
			.select({ slug: sql<string>`lower(${groups.slug})`, id: groups.id })
			.from(groupMembers)
			.innerJoin(groups, eq(groups.id, groupMembers.groupId))
			.where(and(eq(groupMembers.userId, authorId), eq(groupMembers.status, 'activo'), inArray(sql`lower(${groups.slug})`, remaining)));
		for (const g of mine) bySlug.set(g.slug, g.id);
	}
	for (const n of names) {
		if (!byName.has(n) && !bySlug.has(n))
			throw new HTTPException(400, { message: `Datos inválidos: ocultos: ${n} no existe o no es un grupo tuyo`, cause: { field: 'ocultos' } });
	}
	const ids = names.filter((n) => byName.has(n)).map((n) => byName.get(n)!);
	if (ids.length > 0) {
		const rows = await orm()
			.select({ o: links.originId, d: links.destinationId })
			.from(links)
			.where(
				and(
					or(
						and(eq(links.originId, authorId), inArray(links.destinationId, ids)),
						and(inArray(links.originId, ids), eq(links.destinationId, authorId))
					),
					inArray(links.type, [...LINK_TYPES])
				)
			);
		const related = new Set<string>();
		for (const v of rows) related.add(v.o === authorId ? v.d : v.o);
		for (const n of names) {
			const id = byName.get(n);
			if (id && !related.has(id))
				throw new HTTPException(400, { message: `Datos inválidos: ocultos: ${n} no tiene relación con vos`, cause: { field: 'ocultos' } });
		}
	}
	const groupIds = names.filter((n) => bySlug.has(n)).map((n) => bySlug.get(n)!);
	if (groupIds.length > 0) {
		const members = await orm()
			.select({ id: groupMembers.userId })
			.from(groupMembers)
			.where(and(inArray(groupMembers.groupId, groupIds), eq(groupMembers.status, 'activo')));
		for (const m of members) if (m.id !== authorId) ids.push(m.id);
	}
	return [...new Set(ids)];
}
