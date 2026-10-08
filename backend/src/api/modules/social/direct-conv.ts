// TYPE: Functional
// ROLE: Conversaciones directas (permisos y estados).
// RESPONSIBILITY: Quién puede escribir y ciclo aceptar/rechazar/silenciar.
// MAIN OPERATION: canWrite, acceptConversationRequest, setConversationState.

import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { conversations, conversationState, links } from '../../../schema/social.ts';
import { postMessages } from '../../../schema/posts.ts';
import { editWithDeadline, deleteOwn } from './post-ops.ts';
import { blockedBetween } from './blocks.ts';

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
		const { links } = await import('../../../schema/social.ts');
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
