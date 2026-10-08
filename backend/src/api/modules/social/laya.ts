// TYPE: Functional
// ROLE: Laya clasificadora en directos (IA-05): analiza, no habla; solo sellos.
// RESPONSIBILITY: Juzgar cada mensaje (touchChat), exponer señales del hilo
// (alerta de estafa, acuerdos, extracto) y respetar los apagados (chat y global).
// MAIN OPERATION: companionTouch tras cada mensaje; chatSignals para la UI.

import { and, desc, eq, sql } from "drizzle-orm";
import { orm } from "../../../db.ts";
import { chatJuicios } from '../../../schema/moderation.ts';
import { conversations } from '../../../schema/social.ts';
import { postMessages } from '../../../schema/posts.ts';
import { fetchSettings } from "../auth/settings.ts";
import { touchChat } from '../posts/chat-judge.ts';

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
