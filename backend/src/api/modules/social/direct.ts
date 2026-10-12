// TYPE: Functional
// ROLE: Mensajes directos: conversaciones uno a uno con compañía Laya.
// RESPONSIBILITY: Bandeja, chat, envío, edición, borrado, estados y sellos de la acompanante.
// DEFINES: ver marcadores por bloque.
import { publish } from '../../../api/modules/events/index.ts';
import { CreateMessageInput, DirectMessageInput, MESSAGE_LIMITS, UsernameSchema } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { chatJuicios } from '../../../schema/moderation.ts';
import { postMessages } from '../../../schema/posts.ts';
import { conversationReads, conversationState, conversations, links } from '../../../schema/social.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { fetchSettings } from '../auth/privacy.ts';
import { touchChat } from '../posts/verdict.ts';
import { blockedBetween } from './blocks.ts';
import { groupKey, notify } from './notifications.ts';
import { deleteOwn, editWithDeadline, validateBody } from './post-ops.ts';
import { resolveUser } from './network.ts';
import { and, asc, desc, eq, gt, lt, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── direct-conv.ts:  Conversaciones directas (permisos y estados). ──
const par = (a: string, b: string): [string, string] => {
	return a < b ? [a, b] : [b, a];
}


// PRIV-02 + SOC-02: ¿puede `origen` escribirle a `destino`? Bloqueo en cualquier
// sentido o mensajes_de=nadie → no. seguidos → solo si destino sigue a origen
// (aceptado). Mismo 403 genérico sin decir la causa.
/**
 * Dice si el origen puede escribirle un directo al destino (bloqueo y ajuste mensajes_de).
 * @param originId Quien escribe.
 * @param destinationId Destino.
 * @returns True si puede escribir.
 */
/** Símbolo exportado `canWrite`. */
export const canWrite = async (originId: string, destinationId: string): Promise<boolean> => {
	if (originId === destinationId) return false;
	if (await blockedBetween(originId, destinationId)) return false;
	const aj = await fetchSettings(destinationId);
	if (aj.mensajes_de === 'nadie') return false;
	if (aj.mensajes_de === 'seguidos') {
		const f = await orm()
			.select({ id: links.id })
			.from(links)
			.where(
				and(
					eq(links.originId, destinationId),
					eq(links.destinationId, originId),
					eq(links.type, 'sigue'),
					eq(links.status, 'aceptado')
				)
			)
			.limit(1);
		if (!f[0]) return false;
	}
	return true;
}

/** Conversación existente entre a y b. */
export const conversacionDe = async (a: string, b: string): Promise<{ id: string } | null> => {
	const [x, y] = par(a, b);
	const f = await orm()
		.select({ id: conversations.id })
		.from(conversations)
		.where(and(eq(conversations.aId, x), eq(conversations.bId, y)))
		.limit(1);
	return f[0] ?? null;
}

/** Envía un mensaje en una conversación propia (por id). */
export const sendToConversation = async (originId: string, convId: string, cuerpoRaw: string, mediaUrl?: string) => {
	const { otroId } = await exigirPropia(convId, originId);
	const rows = await orm().select({ username: users.username }).from(users).where(eq(users.id, otroId)).limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return sendDirectMessage(originId, rows[0].username, cuerpoRaw, mediaUrl);
};

/** Marca la conversación como leída hasta el mensaje dado (debe pertenecer al hilo). */
export const markReadUntil = async (userId: string, convId: string, messageId: string): Promise<void> => {
	await exigirPropia(convId, userId);
	const m = await orm().select({ id: postMessages.id, createdAt: postMessages.createdAt }).from(postMessages).where(eq(postMessages.id, messageId)).limit(1);
	const row = m[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	const full = await orm().select({ contextId: postMessages.contextId }).from(postMessages).where(and(eq(postMessages.id, messageId), eq(postMessages.contextType, 'directo'))).limit(1);
	if (!full[0] || full[0].contextId !== convId) throw new HTTPException(404, { message: 'No encontrado' });
	await orm()
		.insert(conversationReads)
		.values({ conversationId: convId, userId, readUntil: row.createdAt })
		.onConflictDoNothing();
	await orm()
		.update(conversationReads)
		.set({ readUntil: row.createdAt })
		.where(and(eq(conversationReads.conversationId, convId), eq(conversationReads.userId, userId)));
};

/** Conversación entre a y b, creándola si falta. */
export const conversacionOCrear = async (a: string, b: string): Promise<{ id: string }> => {
	const [x, y] = par(a, b);
	const ins = await orm()
		.insert(conversations)
		.values({ aId: x, bId: y })
		.onConflictDoNothing()
		.returning({ id: conversations.id });
	if (ins[0]) return { id: ins[0].id };
	const ex = await conversacionDe(a, b);
	if (!ex) throw new HTTPException(500, { message: 'Error interno del servidor' });
	return ex;
}

// ¿pertenece el usuario a la conversación? Si no → 404 sin oráculo.
/** Exige membresía propia y devuelve el otro. */
export const exigirPropia = async (convId: string, userId: string): Promise<{ otroId: string }> => {
	const f = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const c = f[0];
	if (!c || (c.aId !== userId && c.bId !== userId))
		throw new HTTPException(404, { message: 'No encontrado' });
	return { otroId: c.aId === userId ? c.bId : c.aId };
}

/** Edita un mensaje directo propio. */
export const editDirectMessage = async (userId: string, mensajeId: string, cuerpoRaw: string) => {
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextType !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextId, userId);
	return editWithDeadline(mensajeId, userId, cuerpoRaw, { contexto: 'directo', ajeno: 404 });
}

/**
 * Borra (lógico) un directo propio.
 * @param userId Autor.
 * @param mensajeId Mensaje directo.
 * @throws HTTPException 404 si no existe o no pertenece.
 */
/** Símbolo exportado `deleteDirectMessage`. */
export const deleteDirectMessage = async (userId: string, mensajeId: string): Promise<void> => {
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextType !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextId, userId);
	return deleteOwn(mensajeId, userId, { contexto: 'directo', ajeno: 404 });
}

// Acepta la solicitud pendiente: solo quien la recibió (solicitadaPor != me).
// Limpia solicitadaPor; el remitente puede volver a escribir.
/**
 * Acepta la solicitud de conversación pendiente (solo quien la recibió).
 * @param userId Quien acepta.
 * @param convId Conversación.
 * @throws HTTPException 404 sin pendiente; 409 si es propia.
 */
/** Símbolo exportado `acceptConversationRequest`. */
export const acceptConversationRequest = async (userId: string, convId: string): Promise<void> => {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés aceptar tu propia solicitud' });
	await orm().update(conversations).set({ requestedBy: null }).where(eq(conversations.id, convId));
}

// Rechaza la solicitud: la descarta y la oculta de la bandeja de quien rechaza.
/**
 * Rechaza la solicitud de conversación y la oculta de la bandeja propia.
 * @param userId Quien rechaza.
 * @param convId Conversación.
 * @throws HTTPException 404 sin pendiente; 409 si es propia.
 */
/** Símbolo exportado `rejectConversationRequest`. */
export const rejectConversationRequest = async (userId: string, convId: string): Promise<void> => {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés rechazar tu propia solicitud' });
	await orm().update(conversations).set({ requestedBy: null }).where(eq(conversations.id, convId));
	await setConversationState(userId, convId, { oculta: true });
}

/**
 * Guarda el estado propio de la conversación (silenciada y/u oculta).
 * @param userId Dueño del estado.
 * @param convId Conversación.
 * @param parche Flags a aplicar.
 * @throws HTTPException 404 si no pertenece.
 */
/** Símbolo exportado `setConversationState`. */
export const setConversationState = async (userId: string, convId: string, parche: { silenciada?: boolean; oculta?: boolean; laya?: boolean }): Promise<void> => {
	await exigirPropia(convId, userId);
	if (parche.laya !== undefined)
		await orm().update(conversations).set({ layaOn: parche.laya }).where(eq(conversations.id, convId));
	await orm()
		.insert(conversationState)
		.values({ conversationId: convId, userId, muted: parche.silenciada ?? false, hidden: parche.oculta ?? false })
		.onConflictDoNothing();
	const set: Record<string, unknown> = {};
	if (parche.silenciada !== undefined) set['muted'] = parche.silenciada;
	if (parche.oculta !== undefined) set['hidden'] = parche.oculta;
	if (Object.keys(set).length)
		await orm()
			.update(conversationState)
			.set(set as never)
			.where(and(eq(conversationState.conversationId, convId), eq(conversationState.userId, userId)));
}

// ── direct-send.ts:  Envío de directos. ──
const validarCuerpoLocal = (raw: string): string => {
	return validateBody(raw);
}

/**
 * Envía un directo (crea la conversación si falta, marca solicitud si aplica, notifica y publica).
 * @param originId Quien envía.
 * @param username Destino por nombre.
 * @param cuerpoRaw Texto crudo (puede ir vacío si hay audio).
 * @param mediaUrl Audio propio opcional (/medios/<uuid>).
 * @returns Id de conversación más el mensaje creado.
 * @throws HTTPException 403 si no puede escribir o la solicitud sigue pendiente; 404 si no existe.
 */
/** Símbolo exportado `sendDirectMessage`. */
export const sendDirectMessage = async (originId: string, username: string, cuerpoRaw: string, mediaUrl?: string) => {
	const target = await resolveUser(username);
	if (!(await canWrite(originId, target.id)))
		throw new HTTPException(403, { message: 'Esta cuenta no acepta mensajes' });
	// SOC-12: hasta aceptar, el remitente no puede escribir más de un mensaje.
	const previa = await conversacionDe(originId, target.id);
	if (previa) {
		const pf = await orm().select().from(conversations).where(eq(conversations.id, previa.id)).limit(1);
		const sol = (pf[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
		if (sol === originId)
			throw new HTTPException(403, { message: 'La solicitud sigue pendiente: esperá la respuesta para seguir escribiendo' });
	}
	const cuerpo = mediaUrl ? cuerpoRaw.trim().slice(0, MESSAGE_LIMITS.cuerpo.max) : validarCuerpoLocal(cuerpoRaw);
	const conv = await conversacionOCrear(originId, target.id);
	// Solicitud: si el destino no sigue al origen y el destino nunca respondió
	// en esta conversación, queda como solicitud hasta que responde.
	try {
		const sigue = await orm()
			.select({ id: links.id })
			.from(links)
			.where(and(eq(links.originId, target.id), eq(links.destinationId, originId), eq(links.type, 'sigue'), eq(links.status, 'aceptado')))
			.limit(1);
		const fila = await orm().select().from(conversations).where(eq(conversations.id, conv.id)).limit(1);
		const c = fila[0] as unknown as { requestedBy?: string | null } | undefined;
		if (c?.requestedBy && c.requestedBy !== originId) {
			await orm().update(conversations).set({ requestedBy: null }).where(eq(conversations.id, conv.id));
		} else if (!sigue[0] && !c?.requestedBy) {
			const resp = await orm()
				.select({ id: postMessages.id })
				.from(postMessages)
				.where(and(eq(postMessages.contextType, 'directo'), eq(postMessages.contextId, conv.id), eq(postMessages.authorId, target.id), sql`${postMessages.deletedAt} IS NULL`))
				.limit(1);
			if (!resp[0]) await orm().update(conversations).set({ requestedBy: originId }).where(eq(conversations.id, conv.id));
		}
	} catch { /* la solicitud es secundaria; el mensaje ya quedó */ }
	const ins = await orm()
		.insert(postMessages)
		.values({ contextType: 'directo', contextId: conv.id, authorId: originId, body: cuerpo, mediaUrl: mediaUrl ?? null })
		.returning({ id: postMessages.id, cuerpo: postMessages.body, media_url: postMessages.mediaUrl, created_at: postMessages.createdAt });
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	await orm().update(conversations).set({ lastMessageAt: sql`now()` }).where(eq(conversations.id, conv.id));
	// Reaparece en la bandeja de ambos al haber actividad nueva.
	await orm()
		.insert(conversationState)
		.values([
			{ conversationId: conv.id, userId: originId, hidden: false },
			{ conversationId: conv.id, userId: target.id, hidden: false }
		])
		.onConflictDoNothing();
	try {
		await notify({
			destinatario: target.id,
			type: 'mensaje_directo',
			actor: originId,
			objectType: 'conversacion',
			objectId: conv.id,
			agrupaKey: groupKey('dm', conv.id)
		});
	} catch { /* el mensaje ya quedó */ }
	// INFRA-04: el aviso ya publica; el cuerpo del mensaje va directo también.
	try {
		await publish(target.id, { type: 'mensaje', datos: { conversacion_id: conv.id, mensaje_id: msg.id, cuerpo: msg.cuerpo, media_url: (msg as { media_url?: string | null }).media_url ?? null } });
		// "escribiendo…" lo manda el cliente por HTTP normal (queda en el canal como tipo aparte si se usa).
	} catch { /* el mensaje ya quedó */ }
	void companionTouch(conv.id, originId, cuerpo).catch(() => {});
	return { conversacion_id: conv.id, ...(msg as Record<string, unknown>) };
}

// Bandeja propia: última actividad primero, con último mensaje y no leídos.
// Cursor por fecha: `antes` (ISO) trae conversations con actividad anterior.
/**
 * Bandeja propia con último mensaje y no leídos (cursor por fecha en `antes`).
 * @param userId Dueño.
 * @param limit Cuántas traer (máx 50).
 * @param antes ISO opcional para paginar.
 * @returns Conversaciones con interlocutor, último mensaje y flags.
 */
/** Símbolo exportado `fetchInbox`. */

// ── direct-read.ts:  Lectura de directos (bandeja y chat). ──
/** Bandeja de directos paginada. */
export const fetchInbox = async (userId: string, limit = 20, antes?: string | null, onlyRequests = false) => {
	const lim = Math.min(50, Math.max(1, limit));
	const cond = antes
		? and(
				or(eq(conversations.aId, userId), eq(conversations.bId, userId)),
				lt(conversations.lastMessageAt, new Date(antes))
			)
		: or(eq(conversations.aId, userId), eq(conversations.bId, userId));
	const convs = await orm()
		.select()
		.from(conversations)
		.where(cond as never)
		.orderBy(desc(conversations.lastMessageAt))
		.limit(lim + 1);
	const tieneMas = convs.length > lim;
	const pagina = convs.slice(0, lim);
	const estados = await orm()
		.select()
		.from(conversationState)
		.where(eq(conversationState.userId, userId));
	const estPorConv = new Map(estados.map((e) => [e.conversationId, e]));
	const lecturas = await orm()
		.select()
		.from(conversationReads)
		.where(eq(conversationReads.userId, userId));
	const leiPorConv = new Map(lecturas.map((l) => [l.conversationId, l.readUntil]));
	const items: Record<string, unknown>[] = [];
	for (const c of pagina) {
		const est = estPorConv.get(c.id);
		if (est?.hidden) continue;
		const sol = (c as unknown as { requestedBy?: string | null }).requestedBy ?? null;
		if (onlyRequests && !(sol && sol !== userId)) continue;
		const otroId = c.aId === userId ? c.bId : c.aId;
		const ou = await orm()
			.select({ username: users.username, fotoUrl: users.photoUrl })
			.from(users)
			.where(eq(users.id, otroId))
			.limit(1);
		const ultimo = await orm()
			.select({ cuerpo: postMessages.body, media_url: postMessages.mediaUrl, created_at: postMessages.createdAt, author_id: postMessages.authorId })
			.from(postMessages)
			.where(and(eq(postMessages.contextType, 'directo'), eq(postMessages.contextId, c.id), sql`${postMessages.deletedAt} IS NULL`))
			.orderBy(desc(postMessages.createdAt), desc(postMessages.id))
			.limit(1);
		const hasta = leiPorConv.get(c.id);
		const nq = await orm()
			.select({ n: sql<string>`COUNT(*)`.as('n') })
			.from(postMessages)
			.where(
				and(
					eq(postMessages.contextType, 'directo'),
					eq(postMessages.contextId, c.id),
					sql`${postMessages.deletedAt} IS NULL`,
					sql`${postMessages.authorId} <> ${userId}`,
					hasta ? gt(postMessages.createdAt, hasta) : sql`TRUE`
				)
			);
		items.push({
			conversacion_id: c.id,
			con: ou[0] ?? null,
			ultimo_mensaje: ultimo[0] ?? null,
			no_leidos: Number(nq[0]?.n ?? 0),
			silenciada: est?.muted ?? false,
			solicitud: (c as unknown as { requestedBy?: string | null }).requestedBy != null,
			solicitada_por_mi: (c as unknown as { requestedBy?: string | null }).requestedBy === userId,
			ultimo_mensaje_at: c.lastMessageAt
		});
	}
	return { conversaciones: items, tiene_mas: tieneMas };
}

// Chat de una conversación: cursor por fecha (`antes`), más nuevos al final.
/**
 * Chat de una conversación (cursor por fecha; abrirla la deja leída).
 * @param userId Miembro que lee.
 * @param convId Conversación.
 * @param limit Cuántos traer (máx 100).
 * @param antes ISO opcional para paginar.
 * @returns Mensajes, tiene_mas y estado de solicitud.
 * @throws HTTPException 404 si no pertenece.
 */
/** Símbolo exportado `fetchChat`. */
export const fetchChat = async (userId: string, convId: string, limit = 50, antes?: string | null) => {
	const { otroId } = await exigirPropia(convId, userId);
	const lim = Math.min(100, Math.max(1, limit));
	const cond = antes
		? and(
				eq(postMessages.contextType, 'directo'),
				eq(postMessages.contextId, convId),
				sql`${postMessages.deletedAt} IS NULL`,
				lt(postMessages.createdAt, new Date(antes))
			)
		: and(
				eq(postMessages.contextType, 'directo'),
				eq(postMessages.contextId, convId),
				sql`${postMessages.deletedAt} IS NULL`
			);
	const rows = await orm()
		.select({ id: postMessages.id, author_id: postMessages.authorId, cuerpo: postMessages.body, media_url: postMessages.mediaUrl, editado_at: postMessages.editedAt, created_at: postMessages.createdAt })
		.from(postMessages)
		.where(cond as never)
		.orderBy(asc(postMessages.createdAt), asc(postMessages.id))
		.limit(lim + 1);
	const fila = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
	// SOC-11 CU-SOC-11-01 postcondición: abrir el hilo deja los mensajes leídos.
	await orm()
		.insert(conversationReads)
		.values({ conversationId: convId, userId, readUntil: sql`now()` })
		.onConflictDoNothing();
	await orm()
		.update(conversationReads)
		.set({ readUntil: sql`now()` })
		.where(and(eq(conversationReads.conversationId, convId), eq(conversationReads.userId, userId)));
	const signals = await chatSignals(convId);
	return { mensajes: rows.slice(0, lim) as Record<string, unknown>[], tiene_mas: rows.length > lim, solicitud: sol != null, solicitada_por_mi: sol === userId, con: otroId, laya_on: (fila[0] as unknown as { layaOn?: boolean } | undefined)?.layaOn ?? true, laya: signals };
}

/**
 * Edita un directo propio dentro del plazo de 15 minutos.
 * @param userId Autor.
 * @param mensajeId Mensaje directo.
 * @param cuerpoRaw Nuevo texto.
 * @returns Fila actualizada.
 * @throws HTTPException 404 si no existe o no pertenece; 400 fuera de plazo.
 */
/** Símbolo exportado `editDirectMessage`. */

// ── send-direct.ts:  Endpoint POST /conversaciones/:id/mensajes (send message). ──
/**
 * The contract removes all doubt: session write with message quota,
 * answers 201 with the sent message.
 */
export const SendDirectContract = {
	path: '/conversaciones/:id/mensajes',
	method: 'POST',
	summary: 'Send a message in a conversation.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('mensaje')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: DirectMessageInput }
	],
	O: v.unknown(),
	outcomes: {
		201: 'Enviado',
	},
	examples: [{ title: 'directo', sends: { cuerpo: 'Hola' }, answers: {} }, { title: 'audio', sends: { cuerpo: '', media_url: '/medios/0f3b2a1e-0000-4000-8000-000000000000' }, answers: {} }]
} satisfies Contract;


/**
 * Ready Hono app answering POST /conversaciones/:id/mensajes.
 * Mount it with `app.route('/', sendDirect)`.
 */
export const sendDirect = defineEndpoint(SendDirectContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await sendToConversation(ctx.user.userId, String(ctx.params['id']), String(ctx.body['cuerpo'] ?? ''), typeof ctx.body['media_url'] === 'string' ? String(ctx.body['media_url']) : undefined);
	return { status: 201, body: out };
});

// ── edit-direct.ts:  Endpoint PATCH /mensajes/:id (edit own direct). ──
/**
 * The contract removes all doubt: session write, only own message
 * within the window (someone else's is 404), answers 200 edited.
 */
export const EditDirectContract = {
	path: '/mensajes/:id',
	method: 'PATCH',
	summary: 'Edit my direct message.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: CreateMessageInput }
	],
	O: v.unknown(),
	outcomes: { 200: 'Editado' },
	examples: [{ title: 'edita', sends: { cuerpo: 'Perdón, mañana' }, answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /mensajes/:id.
 * Mount it with `app.route('/', editDirect)`.
 */
export const editDirect = defineEndpoint(EditDirectContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return editDirectMessage(ctx.user.userId, String(ctx.params['id']), String(ctx.body['cuerpo']));
});

// ── delete-direct.ts:  Endpoint DELETE /mensajes/:id (delete own direct). ──
/**
 * The contract removes all doubt: session write, only own message
 * (someone else's is 404), always 204.
 */
export const DeleteDirectContract = {
	path: '/mensajes/:id',
	method: 'DELETE',
	summary: 'Delete my direct message.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Borrado' },
	examples: [{ title: 'borra', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /mensajes/:id.
 * Mount it with `app.route('/', deleteDirect)`.
 */
export const deleteDirect = defineEndpoint(DeleteDirectContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await deleteDirectMessage(ctx.user.userId, String(ctx.params['id']));
	return { status: 204 };
});

/**
 * The contract removes all doubt: own session read, date cursor
 * (`antes`) with limit 20, no total (the client follows the cursor).
 */
export const ListInboxContract = {
	path: '/conversaciones',
	method: 'GET',
	summary: 'List my conversations (?estado=solicitud filters pending).',
	tags: ['social'],
	guards: [requireSession],
	I: [{ from: 'query', schema: v.object({ antes: v.optional(v.string()), limit: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'limit no es entero'))), estado: v.optional(v.picklist(['solicitud'])) }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'bandeja', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /conversaciones.
 * Mount it with `app.route('/', listInbox)`.
 */
export const listInbox = defineEndpoint(ListInboxContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const antes = ctx.query['antes'] === undefined ? null : String(ctx.query['antes']);
	const limit = ctx.query['limit'] === undefined ? 20 : Number(ctx.query['limit']) || 20;
	const onlyRequests = ctx.query['estado'] === 'solicitud';
	return fetchInbox(ctx.user.userId, limit, antes, onlyRequests);
});

// ── read-chat.ts:  Endpoint GET /conversaciones/:id/mensajes (chat with date cursor). ──
const ChatQuery = v.object({
	antes: v.optional(v.string(), undefined),
	limit: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'limit no es entero')), undefined)
});

/**
 * The contract removes all doubt: own session read, date cursor
 * (`antes`) with limit 50, someone else's chat is 404.
 */
export const ReadChatContract = {
	path: '/conversaciones/:id/mensajes',
	method: 'GET',
	summary: 'List one conversation thread.',
	tags: ['social'],
	guards: [requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: ChatQuery }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'chat', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /conversaciones/:id/mensajes.
 * Mount it with `app.route('/', readChat)`.
 */
export const readChat = defineEndpoint(ReadChatContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const antes = ctx.query['antes'] === undefined ? null : String(ctx.query['antes']);
	const limit = ctx.query['limit'] === undefined ? 50 : Number(ctx.query['limit']) || 50;
	return fetchChat(ctx.user.userId, String(ctx.params['id']), limit, antes);
});

// ── open-conversation.ts:  Endpoint POST /conversaciones (open or find a chat). ──
/**
 * The contract removes all doubt: session write, opens (or finds) the chat
 * with the username, answers 201 with Location of the conversation.
 */
export const OpenConversationContract = {
	path: '/conversaciones',
	method: 'POST',
	summary: 'Open (or find) a conversation with a user.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: v.object({ con: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 201: 'Abierta' },
	examples: [{ title: 'abre chat', sends: { con: 'laya' }, answers: { id: '0f3b2a1e-0000-4000-8000-000000000000' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /conversaciones.
 * Mount it with `app.route('/', openConversation)`.
 */
export const openConversation = defineEndpoint(OpenConversationContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const target = await resolveUser(String(ctx.body['con']));
	if (target.id === ctx.user.userId) throw new HTTPException(400, { message: 'Datos inválidos: no podés abrir un chat con vos mismo' });
	const conv = await conversacionOCrear(ctx.user.userId, target.id);
	return { status: 201, headers: { Location: `/conversaciones/${conv.id}` }, body: { id: conv.id } };
});

// ── update-conversation.ts:  Endpoint PATCH /conversaciones/:id (state, mute, read mark). ──
/**
 * The contract removes all doubt: session write, every present field applies.
 */
export const UpdateConversationContract = {
	path: '/conversaciones/:id',
	method: 'PATCH',
	summary: 'Accept/reject, mute/hide or mark a conversation read.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ estado: v.optional(v.picklist(['aceptada', 'rechazada'])), silenciada: v.optional(v.boolean()), oculta: v.optional(v.boolean()), laya: v.optional(v.boolean()), leido_hasta: v.optional(v.pipe(v.string(), v.uuid())) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'Actualizada', 204: 'Rechazada' },
	examples: [{ title: 'silencia chat', sends: { silenciada: true }, answers: { ok: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /conversaciones/:id.
 * Mount it with `app.route('/', updateConversation)`.
 */
export const updateConversation = defineEndpoint(UpdateConversationContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const convId = String(ctx.params['id']);
	const body = ctx.body as { estado?: string; silenciada?: boolean; oculta?: boolean; laya?: boolean; leido_hasta?: string };
	if (body['estado'] === 'rechazada') {
		await rejectConversationRequest(ctx.user.userId, convId);
		return { status: 204 };
	}
	if (body['estado'] === 'aceptada') await acceptConversationRequest(ctx.user.userId, convId);
	if (body['silenciada'] !== undefined || body['oculta'] !== undefined || body['laya'] !== undefined)
		await setConversationState(ctx.user.userId, convId, { silenciada: body['silenciada'], oculta: body['oculta'], laya: body['laya'] });
	if (body['leido_hasta'] !== undefined) await markReadUntil(ctx.user.userId, convId, String(body['leido_hasta']));
	return { ok: true };
});

// ── laya.ts:  Laya clasificadora en directos (IA-05): analiza, no habla; solo sellos. ──
/** Señales del hilo para la UI: alerta vigente, acuerdos y extracto. */
export type ChatSignals = { alert: string | null; deals: string[]; total: number; since: string | null };

/**
 * ¿Actúa Laya en esta conversación? (chat prendido y nadie con apagado global).
 * @param conversationId Conversación directa.
 * @returns True si clasifica y muestra sellos.
 */
/** Símbolo exportado `companionAllowed`. */
export const companionAllowed = async (conversationId: string): Promise<boolean> => {
	const conv = await orm().select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
	const row = conv[0] as unknown as { aId?: string; bId?: string; layaOn?: boolean } | undefined;
	if (!row || row.layaOn === false) return false;
	if (!row.aId || !row.bId) return false;
	const [a, b] = await Promise.all([fetchSettings(row.aId), fetchSettings(row.bId)]);
	return !(a as { laya_off?: boolean }).laya_off && !(b as { laya_off?: boolean }).laya_off;
};

/** Texto de un juicio (lo que Laya clasificó, ya acotado). */
const judgmentText = (content: Record<string, unknown>): string => String(content['text'] ?? 'acuerdo').slice(0, 160);

/**
 * Señales del hilo: última alerta, acuerdos y extracto (conteo y arranque).
 * @param conversationId Conversación directa.
 * @returns Sellos listos para mostrar (sin generar texto).
 */
/** Símbolo exportado `chatSignals`. */
export const chatSignals = async (conversationId: string): Promise<ChatSignals> => {
	const scope = and(eq(chatJuicios.contextType, 'directo'), eq(chatJuicios.contextId, conversationId));
	const [alerts, ops, count] = await Promise.all([
		orm().select({ content: chatJuicios.content }).from(chatJuicios)
			.where(and(scope, eq(chatJuicios.kind, 'alerta'))).orderBy(desc(chatJuicios.createdAt)).limit(1),
		orm().select({ content: chatJuicios.content }).from(chatJuicios)
			.where(and(scope, eq(chatJuicios.kind, 'operacion'))).orderBy(desc(chatJuicios.createdAt)).limit(5),
		orm().select({ id: postMessages.id, createdAt: postMessages.createdAt }).from(postMessages)
			.where(and(eq(postMessages.contextType, 'directo'), eq(postMessages.contextId, conversationId), sql`${postMessages.deletedAt} IS NULL`, eq(postMessages.deleted, false)))
			.orderBy(postMessages.createdAt).limit(10000)
	]);
	const first = count[0];
	return {
		alert: alerts[0] ? judgmentText(alerts[0].content as Record<string, unknown>) : null,
		deals: ops.map((r) => judgmentText(r.content as Record<string, unknown>)).reverse(),
		total: count.length,
		since: first ? String(first.createdAt) : null
	};
};

/**
 * Tras cada directo: si Laya actúa acá, clasifica en silencio (nunca habla).
 * @param conversationId Conversación directa.
 * @param authorId Quien escribió.
 * @param body Texto del mensaje.
 */
/** Símbolo exportado `companionTouch`. */
export const companionTouch = async (conversationId: string, authorId: string, body: string): Promise<void> => {
	if (!(await companionAllowed(conversationId))) return;
	await touchChat(conversationId, authorId, body);
};
