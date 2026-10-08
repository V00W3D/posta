// TYPE: Functional
// ROLE: Envío de directos.
// RESPONSIBILITY: Validar cuerpo y enviar mensaje directo con notify.
// MAIN OPERATION: sendDirectMessage.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { conversations, conversationState, links } from '../../../schema/social.ts';
import { postMessages } from '../../../schema/posts.ts';
import { companionTouch } from './laya.ts';
import { validateBody } from './post-ops.ts';
import { notify } from './notifications-svc.ts';
import { resolveUser } from './resolve.ts';
import { canWrite, conversacionDe, conversacionOCrear } from './direct-conv.ts';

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
		const { links } = await import('../../../schema/social.ts');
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
