// TYPE: Functional
// ROLE: Conversaciones directas y sus estados.
// RESPONSIBILITY: Conversaciones directas y sus estados.
// MAIN OPERATION: canWrite, sendDirectMessage, fetchInbox, fetchChat

import { and, asc, desc, eq, gt, lt, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { orm } from "../../../db.ts";
import { conversations, conversationState, conversationReads, postMessages, users, links } from "../../../schema.ts";
import { chatSignals, companionTouch } from "./laya.ts";
import { validateBody, editWithDeadline, deleteOwn } from './post-ops.ts';
import { notify } from './notifications-svc.ts';
import { blockedBetween } from './blocks.ts';
import { resolveUser } from './resolve.ts';

// Propósito: un solo lugar para directos; comparte tabla mensajes con posta
// (contexto_tipo directo, contexto_id = conversacion.id). Si falla, nada se guarda.
// Cadena: POST /mensajes/directos/:username → valida → guarda → notifica → lector lee.

// Par ordenado: el menor primero (respeta CHECK a_id < b_id).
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
	const { fetchSettings } = await import('../auth/settings.ts');
	const aj = await fetchSettings(destinationId);
	if (aj.mensajes_de === 'nadie') return false;
	if (aj.mensajes_de === 'seguidos') {
		const { links } = await import('../../../schema.ts');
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

const conversacionDe = async (a: string, b: string): Promise<{ id: string } | null> => {
	const [x, y] = par(a, b);
	const f = await orm()
		.select({ id: conversations.id })
		.from(conversations)
		.where(and(eq(conversations.aId, x), eq(conversations.bId, y)))
		.limit(1);
	return f[0] ?? null;
}

const conversacionOCrear = async (a: string, b: string): Promise<{ id: string }> => {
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
const exigirPropia = async (convId: string, userId: string): Promise<{ otroId: string }> => {
	const f = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const c = f[0];
	if (!c || (c.aId !== userId && c.bId !== userId))
		throw new HTTPException(404, { message: 'No encontrado' });
	return { otroId: c.aId === userId ? c.bId : c.aId };
}

const validarCuerpoLocal = (raw: string): string => {
	return validateBody(raw);
}

/**
 * Envía un directo (crea la conversación si falta, marca solicitud si aplica, notifica y publica).
 * @param originId Quien envía.
 * @param username Destino por nombre.
 * @param cuerpoRaw Texto crudo.
 * @returns Id de conversación más el mensaje creado.
 * @throws HTTPException 403 si no puede escribir o la solicitud sigue pendiente; 404 si no existe.
 */
/** Símbolo exportado `sendDirectMessage`. */
export const sendDirectMessage = async (originId: string, username: string, cuerpoRaw: string) => {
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
	const cuerpo = validarCuerpoLocal(cuerpoRaw);
	const conv = await conversacionOCrear(originId, target.id);
	// Solicitud: si el destino no sigue al origen y el destino nunca respondió
	// en esta conversación, queda como solicitud hasta que responde.
	try {
		const { links } = await import('../../../schema.ts');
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
		.values({ contextType: 'directo', contextId: conv.id, authorId: originId, body: cuerpo })
		.returning({ id: postMessages.id, cuerpo: postMessages.body, created_at: postMessages.createdAt });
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
			agrupaKey: `dm:${conv.id}`
		});
	} catch { /* el mensaje ya quedó */ }
	// INFRA-04: el aviso ya publica; el cuerpo del mensaje va directo también.
	try {
		const { publish } = await import('../../../api/modules/events/index.ts');
		await publish(target.id, { type: 'mensaje', datos: { conversacion_id: conv.id, mensaje_id: msg.id, cuerpo: msg.cuerpo } });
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
export const fetchInbox = async (userId: string, limit = 20, antes?: string | null) => {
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
		const otroId = c.aId === userId ? c.bId : c.aId;
		const ou = await orm()
			.select({ username: users.username, fotoUrl: users.photoUrl })
			.from(users)
			.where(eq(users.id, otroId))
			.limit(1);
		const ultimo = await orm()
			.select({ cuerpo: postMessages.body, created_at: postMessages.createdAt, author_id: postMessages.authorId })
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
			muted: est?.muted ?? false,
			solicitud: (c as unknown as { requestedBy?: string | null }).requestedBy != null,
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
		.select({ id: postMessages.id, author_id: postMessages.authorId, cuerpo: postMessages.body, editado_at: postMessages.editedAt, created_at: postMessages.createdAt })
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
 * Marca una conversación como leída hasta ahora.
 * @param userId Miembro.
 * @param convId Conversación.
 * @throws HTTPException 404 si no pertenece.
 */
/** Símbolo exportado `markRead`. */
export const markRead = async (userId: string, convId: string): Promise<void> => {
	await exigirPropia(convId, userId);
	await orm()
		.insert(conversationReads)
		.values({ conversationId: convId, userId, readUntil: sql`now()` })
		.onConflictDoNothing();
	await orm()
		.update(conversationReads)
		.set({ readUntil: sql`now()` })
		.where(and(eq(conversationReads.conversationId, convId), eq(conversationReads.userId, userId)));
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
