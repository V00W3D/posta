// TYPE: Functional
// ROLE: Mensajes del chat: hilos paginados, alta, edición y borrado propio.
// RESPONSIBILITY: Filas de mensajes, publicar, listar, editar y borrar propio.
// DEFINES: ver marcadores por bloque.
import { publish } from '../../../api/modules/events/index.ts';
import { blockedBetween, deleteOwn, editWithDeadline, groupKey, notify, validateBody } from '../../../api/modules/social/index.ts';
import { CreateMessageInput, MESSAGE_LIMITS, fieldError } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { postItems, postMessages, posts } from '../../../schema/posts.ts';
import { siteAdmin } from '../../authz.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, optionalUser, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { canSee } from '../../visibility.ts';
import { postDetailById } from './feed-rows.ts';
import { postAuthorOf, requireVisiblePost, viewerOf, visible } from './base.ts';
import { readMessage } from './meetups.ts';
import { touchPost } from './verdict.ts';
import { and, asc, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── message-rows.ts:  Filas de mensajes (chat paginado, hilos, meetup). ──
/**
 * Chat de la posta paginado (más nuevos al final; bloqueado o invisible → 404).
 * @param id Posta.
 * @param userId Visor o null.
 * @param page Límite y offset.
 * @returns Mensajes y total.
 * @throws HTTPException 404 si la posta no es visible o hay bloqueo.
 */
/** Símbolo exportado `listMessageRows`. */
export const listMessageRows = async (
	id: string,
	userId: string | null = null,
	page: { limit?: number; offset?: number } = {}
): Promise<{ mensajes: Record<string, unknown>[]; total: number }> => {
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
	if (userId) {
		const autor = (r as unknown as Record<string, string>).author_id;
		if (autor && autor !== userId) {
			if (await blockedBetween(userId, autor)) throw new HTTPException(404, { message: 'No encontrado' });
		}
	}
	const limit = Math.min(50, Math.max(1, page.limit ?? 50));
	const offset = Math.max(0, page.offset ?? 0);
	const totalRows = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(postMessages)
		.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta'), eq(postMessages.deleted, false)));
	const total = Number(totalRows[0]?.n ?? 0);
	const rows = await orm()
		.select({
			id: postMessages.id,
			author_id: postMessages.authorId,
			author_username: users.username,
			cuerpo: postMessages.body,
			parent_id: postMessages.parentId,
			editado_at: postMessages.editedAt,
			created_at: postMessages.createdAt
		})
		.from(postMessages)
		.innerJoin(users, eq(users.id, postMessages.authorId))
		.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta'), eq(postMessages.deleted, false)))
		.orderBy(asc(postMessages.createdAt), asc(postMessages.id))
		.limit(limit)
		.offset(offset);
	return { mensajes: rows as Record<string, unknown>[], total };
}

// Chat: publica un mensaje con detecciones del lector (POST-16: bloqueado → 404 sin oráculo).
// POST-14: parentId opcional — el padre debe ser un mensaje vivo de la misma posta;
// se camina la cadena de padres y más de MAX_THREAD_DEPTH (20) niveles es 400.
/** Tope de anidamiento del hilo (POST-14): más niveles es 400. */
export const MAX_THREAD_DEPTH = 20;

/** Profundidad del mensaje (0 = raíz); 400 si el padre es ajeno o se supera el tope. */
export const threadDepthOf = async (parentId: string | null, id: string): Promise<number> => {
	if (!parentId) return 0;
	let depth = 0;
	let current: string | null = parentId;
	const seen = new Set<string>();
	while (current) {
		if (seen.has(current))
			throw new HTTPException(400, { message: 'Datos inválidos: padre: ciclo en el hilo', cause: { field: 'parent_id' } });
		seen.add(current);
		const rows: Array<{ contextId: string; contextType: string; deleted: boolean; parentId: string | null }> = await orm()
			.select({ contextId: postMessages.contextId, contextType: postMessages.contextType, deleted: postMessages.deleted, parentId: postMessages.parentId })
			.from(postMessages)
			.where(eq(postMessages.id, current))
			.limit(1);
		const p = rows[0];
		if (!p || p.contextId !== id || p.contextType !== 'posta' || p.deleted)
			throw new HTTPException(400, { message: 'Datos inválidos: padre: debe ser un mensaje de esta publicación', cause: { field: 'parent_id' } });
		depth += 1;
		if (depth > MAX_THREAD_DEPTH)
			throw new HTTPException(400, { message: `Datos inválidos: padre: el hilo no puede pasar los ${MAX_THREAD_DEPTH} niveles`, cause: { field: 'parent_id' } });
		current = p.parentId;
	}
	return depth;
}

/**
 * Publica un mensaje en el chat de la posta (avisa a autor y participantes, publica evento).
 * @param userId Autor del mensaje.
 * @param id Posta.
 * @param cuerpoRaw Texto crudo.
 * @param parentId Padre del hilo o null (raíz).
 * @returns Mensaje creado y detecciones del lector.
 * @throws HTTPException 404 si la posta no es visible o hay bloqueo.
 */
 /** Símbolo exportado `createMessageRow`. */
export const createMessageRow = async (
	userId: string,
	id: string,
	cuerpoRaw: string,
	parentId: string | null = null
): Promise<{ mensaje: Record<string, unknown>; detecciones: ReturnType<typeof readMessage> }> => {
	await requireVisiblePost(id);
	const canalRow = await orm().select({ canal: posts.canal }).from(posts).where(eq(posts.id, id)).limit(1);
	if (canalRow[0]?.canal === 'mercado') throw new HTTPException(403, { message: 'Sin comentarios en mercado: charlá por MD.' });
	if (canalRow[0]?.canal === 'eventos') throw new HTTPException(403, { message: 'Sin comentarios en eventos: confirmá tu asistencia.' });
	const autor = await postAuthorOf(id);
	if (autor && autor !== userId) {
		if (await blockedBetween(userId, autor)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const cuerpo = validateBody(cuerpoRaw);
	await threadDepthOf(parentId, id);
	const ins = await orm()
		.insert(postMessages)
		.values({ contextType: "posta" as const, contextId: id, authorId: userId, body: cuerpo, parentId })
		.returning({
			id: postMessages.id,
			author_id: postMessages.authorId,
			cuerpo: postMessages.body,
			parent_id: postMessages.parentId,
			editado_at: postMessages.editedAt,
			created_at: postMessages.createdAt
		});
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	const authorRow = await orm()
		.select({ username: users.username })
		.from(users)
		.where(eq(users.id, userId));
	(msg as Record<string, unknown>)['author_username'] = authorRow[0]?.username ?? '';
	// SOC-06: avisa al autor y a cada participante del hilo, sin autoaviso
	// (notify() ya filtra uno mismo, bloqueados y silenciados).
	try {
		const hilos = await orm()
			.select({ authorId: postMessages.authorId })
			.from(postMessages)
			.where(and(eq(postMessages.contextId, id), eq(postMessages.contextType, 'posta')));
		const destinos = new Set<string>();
		if (autor && autor !== userId) destinos.add(autor);
		for (const h of hilos) if (h.authorId !== userId) destinos.add(h.authorId);
		for (const d of destinos)
			await notify({ destinatario: d, type: 'mensaje_posta', actor: userId, objectType: 'posta', objectId: id, agrupaKey: groupKey('msg', id) });
		// INFRA-04: el cuerpo del mensaje de posta también viaja (el aviso ya publicó).
		try {
			for (const d of destinos)
				await publish(d, { type: 'mensaje_posta', datos: { posta_id: id, mensaje_id: msg.id, cuerpo: msg.cuerpo } });
		} catch { /* el mensaje ya quedó */ }
	} catch { /* el mensaje ya quedó */ }
	await touchPost(id);
	return { mensaje: msg as Record<string, unknown>, detecciones: readMessage(cuerpo) };
}

// Edita el propio mensaje dentro de los 15 minutos; ajeno → 403 (sin oráculo:
// el recurso es público para quien ve la posta). El admin modera sin plazo.
/**
 * Edita el propio mensaje del chat dentro de 15 minutos (admin modera sin plazo).
 * @param userId Autor.
 * @param id Posta.
 * @param messageId Mensaje.
 * @param cuerpoRaw Nuevo texto.
 * @returns Fila actualizada.
 * @throws HTTPException 403 si es ajeno; 404 si no visible.
 */
/** Símbolo exportado `editMessageRow`. */
export const editMessageRow = async (
	userId: string,
	id: string,
	messageId: string,
	cuerpoRaw: string
): Promise<Record<string, unknown>> => {
	await requireVisiblePost(id);
	const admin = await siteAdmin(userId);
	return editWithDeadline(messageId, userId, cuerpoRaw, { contexto: 'posta', contextoId: id, ajeno: 403, admin });
}

// Borra el propio mensaje (baja física: sin columnas de borrado en el schema);
// ajeno → 403, salvo admin que modera.
/**
 * Borra un mensaje del chat (baja física; admin borra ajeno).
 * @param userId Quien borra.
 * @param id Posta.
 * @param messageId Mensaje.
 * @throws HTTPException 403 si es ajeno; 404 si no visible.
 */
/** Símbolo exportado `deleteMessageRow`. */
export const deleteMessageRow = async (userId: string, id: string, messageId: string): Promise<void> => {
	await requireVisiblePost(id);
	const admin = await siteAdmin(userId);
	return deleteOwn(messageId, userId, { contexto: 'posta', contextoId: id, ajeno: 403, fisico: true, admin });
}

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat.
/**
 * Fija el encuentro (solo autor o participantes): agrega items y deja constancia en el chat.
 * @param userId Quien lo fija.
 * @param id Posta.
 * @param lugarRaw Lugar crudo.
 * @param cuandoRaw Cuándo crudo.
 * @returns Mensaje de constancia creado.
 * @throws HTTPException 400 si lugar/cuándo no miden 1–200; 404 si no participa o no existe.
 */
/** Símbolo exportado `setMeetupRow`. */
export const setMeetupRow = async (
	userId: string,
	id: string,
	lugarRaw: string,
	cuandoRaw: string
): Promise<Record<string, unknown>> => {
	const lugar = lugarRaw.trim();
	const cuando = cuandoRaw.trim();
	if (!lugar || [...lugar].length > MESSAGE_LIMITS.meetup.max || !cuando || [...cuando].length > MESSAGE_LIMITS.meetup.max) {
		throw fieldError(!lugar ? 'lugar' : [...lugar].length > MESSAGE_LIMITS.meetup.max ? 'lugar' : 'cuando', 'lugar y cuándo deben medir 1 a 200 caracteres');
	}
	const autorRows = await orm()
		.select({ authorId: posts.authorId })
		.from(posts)
		.where(and(eq(posts.id, id), eq(posts.deleted, false)))
		.limit(1);
	const autor = autorRows[0];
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
	const maxRows = await orm()
		.select({ m: sql<string>`COALESCE(MAX(${postItems.position}), 0)`.as('m') })
		.from(postItems)
		.where(eq(postItems.postId, id));
	const pos = Number(maxRows[0]?.m ?? 0) + 1;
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

/**
 * Detección del lector sobre un mensaje (tipo, resumen y acción).
 */

// ── create-message.ts:  Endpoint POST /posts/:id/mensajes (publishes in the chat). ──
/**
 * The contract removes all doubt: session write with message quota,
 * answers 201 with the message plus the detections the service found.
 */
export const CreateMessageContract = {
	path: '/postas/:id/comentarios',
	method: 'POST',
	summary: 'Publish a message in the posta chat.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('mensaje')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: CreateMessageInput }
	],
	outcomes: {
		201: 'Creado',
	},
	examples: [
		{
			title: 'chat line',
			sends: { cuerpo: 'Paso mañana a la tarde' },
			answers: { mensaje: { id: '0f3b2a1e-...' } },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts/:id/mensajes.
 * Mount it with `app.route('/', createMessage)`.
 */
export const createMessage = defineEndpoint(CreateMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const parentRaw = ctx.body['parent_id'];
	const parentId = typeof parentRaw === 'string' && parentRaw.trim() ? parentRaw.trim() : null;
	const { mensaje, detecciones } = await createMessageRow(
		ctx.user.userId,
		String(ctx.params['id']),
		String(ctx.body['cuerpo']),
		parentId
	);
	return { status: 201, body: { mensaje, detecciones } };
});

// ── list-messages.ts:  Endpoint GET /posts/:id/mensajes (public read for visible postas). ──
/**
 * The contract removes all doubt: public read (no guards), offset page from
 * the feed caps (def 20, max 50), answers the message array with the paging
 * headers. Private or blocked postas answer the same 404 as the public
 * detail (no oracle); writing still needs session (POST keeps its guard).
 */
/** Símbolo exportado `ListMessagesContract`. */
export const ListMessagesContract = {
	path: '/postas/:id/comentarios',
	method: 'GET',
	summary: 'List the chat messages of a posta.',
	tags: ['posts'],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.array(v.unknown()),
	examples: [{ title: 'chat page', answers: [{ id: '0f3b2a1e-...' }] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts/:id/mensajes.
 * Mount it with `app.route('/', listMessages)`.
 */
export const listMessages = defineEndpoint(ListMessagesContract, async (ctx, c) => {
	const page = ctx.page as OffsetPage;
	const me = await optionalUser(c);
	const { mensajes, total } = await listMessageRows(String(ctx.params['id']), me?.userId ?? null, {
		limit: page.limit,
		offset: page.offset
	});
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return mensajes;
});

// ── update-message.ts:  Endpoint PATCH /posts/:id/mensajes/:mensajeId (edits the own message). ──
/**
 * The contract removes all doubt: session write, own message within
 * 15 minutes, foreign is 403, malformed ids are 404 without oracle.
 */
export const UpdateMessageContract = {
	path: '/comentarios/:id',
	method: 'PATCH',
	summary: 'Edit the own chat message.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{
			from: 'params',
			schema: v.object({ id: v.pipe(v.string(), v.uuid()), mensajeId: v.pipe(v.string(), v.uuid()) })
		},
		{ from: 'body', schema: CreateMessageInput }
	],
	examples: [
		{
			title: 'fix typo',
			sends: { cuerpo: 'Paso mañana a las 15' },
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /posts/:id/mensajes/:mensajeId.
 * Mount it with `app.route('/', updateMessage)`.
 */
export const updateMessage = defineEndpoint(UpdateMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return editMessageRow(
		ctx.user.userId,
		String(ctx.params['id']),
		String(ctx.params['mensajeId']),
		String(ctx.body['cuerpo'])
	);
});

// ── delete-message.ts:  Endpoint DELETE /posts/:id/mensajes/:mensajeId (deletes the own message). ──
/**
 * The contract removes all doubt: session write, own message (foreign 403),
 * always 204 idempotent, malformed ids are 404 without oracle.
 */
export const DeleteMessageContract = {
	path: '/comentarios/:id',
	method: 'DELETE',
	summary: 'Delete the own chat message.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{
			from: 'params',
			schema: v.object({ id: v.pipe(v.string(), v.uuid()), mensajeId: v.pipe(v.string(), v.uuid()) })
		}
	],
	outcomes: { 204: 'Borrado' },
	examples: [{ title: 'remove mine', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /posts/:id/mensajes/:mensajeId.
 * Mount it with `app.route('/', deleteMessage)`.
 */
export const deleteMessage = defineEndpoint(DeleteMessageContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await deleteMessageRow(ctx.user.userId, String(ctx.params['id']), String(ctx.params['mensajeId']));
	return { status: 204 };
});
