// TYPE: Functional
// ROLE: Lectura de directos (bandeja y chat).
// RESPONSIBILITY: Inbox paginado, chat paginado y marcado leído.
// MAIN OPERATION: fetchInbox, fetchChat, markRead.

import { and, asc, desc, eq, gt, lt, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { conversations, conversationState, conversationReads } from '../../../schema/social.ts';
import { postMessages } from '../../../schema/posts.ts';
import { users } from '../../../schema/auth.ts';
import { chatSignals } from './laya.ts';
import { exigirPropia } from './direct-conv.ts';

/** Bandeja de directos paginada. */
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
