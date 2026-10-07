// TYPE: Functional
// ROLE: Laya compañera en directos (IA-05): no obligatoria, se apaga por chat o global.
// RESPONSIBILITY: Juzgar en silencio (touchChat), hablar solo cuando aporta
// (mención @laya, alerta de estafa, cierre de acuerdo) y respetar los apagados.
// MAIN OPERATION: companionTouch tras cada mensaje directo; speak inserta como usuaria laya.

import { and, desc, eq, sql } from "drizzle-orm";
import { orm } from "../../../db.ts";
import {
	chatJuicios,
	conversations,
	conversationState,
	postMessages,
	users
} from "../../../schema.ts";
import { fetchSettings } from "../auth/settings.ts";
import { notify } from "./common.ts";
import { touchChat } from "../posts/juicio.ts";

/** Nombre de la usuaria sistema que encarna a Laya. */
export const LAYA_USERNAME = 'laya';

/** Motivo por el que Laya toma la palabra. */
export type CompanionKind = 'resumen' | 'acuerdos' | 'ayuda' | 'casual' | 'alerta' | 'cierre';

/** Id cacheado de la usuaria sistema (se crea sola si falta). */
let cachedLayaId: string | null = null;

/**
 * Id de la usuaria sistema laya (la crea con rol user si no existe; nunca inicia sesión).
 * @returns Id de la fila users.username = laya.
 */
export const layaUserId = async (): Promise<string> => {
	if (cachedLayaId) return cachedLayaId;
	const rows = await orm().select({ id: users.id }).from(users).where(eq(users.username, LAYA_USERNAME)).limit(1);
	if (rows[0]) {
		cachedLayaId = rows[0].id;
		return cachedLayaId;
	}
	const roleRows = await orm().select({ roleId: users.roleId }).from(users).limit(1);
	const ins = await orm()
		.insert(users)
		.values({
			username: LAYA_USERNAME,
			passHash: '!',
			email: 'laya@posta.local',
			roleId: roleRows[0]?.roleId ?? sql`(SELECT id FROM roles WHERE nombre = 'user' LIMIT 1)`,
			bio: 'Compañera del barrio: resume, avisa y ayuda si la mencionás (@laya). Se apaga cuando quieras.'
		})
		.returning({ id: users.id });
	const created = ins[0];
	if (!created) throw new Error('laya user missing');
	cachedLayaId = created.id;
	return cachedLayaId;
};

/**
 * ¿Puede hablar Laya en esta conversación? (chat prendido y nadie con apagado global).
 * @param conversationId Conversación directa.
 * @returns True si el compañero está permitido.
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

/**
 * Genera texto corto con el modelo local (null si no hay modelo; nunca bloquea).
 * @param system Persona del compañero.
 * @param user Último pedido ya contextualizado.
 * @returns Texto o null.
 */
/** Símbolo exportado `generateCompanion`. */
export const generateCompanion = async (system: string, user: string): Promise<string | null> => {
	try {
		const base = process.env['LAYA_CHAT_URL'] ?? 'http://127.0.0.1:8181';
		const res = await fetch(`${base}/v1/chat/completions`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				messages: [
					{ role: 'system', content: system },
					{ role: 'user', content: user }
				],
				max_tokens: 120,
				temperature: 0.5
			}),
			signal: AbortSignal.timeout(45000)
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
		const text = (data.choices?.[0]?.message?.content ?? '').trim();
		return text ? text.slice(0, 600) : null;
	} catch { return null; }
};

/** Lee los últimos mensajes legibles de la conversación (más viejos primero). */
const recentTexts = async (conversationId: string, limit: number): Promise<Array<{ author: string; body: string }>> => {
	const rows = await orm()
		.select({ authorId: postMessages.authorId, body: postMessages.body, username: users.username })
		.from(postMessages)
		.innerJoin(users, eq(users.id, postMessages.authorId))
		.where(and(eq(postMessages.contextType, 'directo'), eq(postMessages.contextId, conversationId), sql`${postMessages.deletedAt} IS NULL`, eq(postMessages.deleted, false)))
		.orderBy(desc(postMessages.createdAt))
		.limit(limit);
	return rows.reverse().map((r) => ({ author: r.username === LAYA_USERNAME ? 'Laya' : r.username, body: r.body }));
};

/**
 * Laya toma la palabra: inserta su mensaje, refresca la conversación y avisa en vivo.
 * @param conversationId Conversación directa.
 * @param text Lo que dice (ya redactado, corto).
 * @param kind Motivo (queda en el juicio).
 * @param alert Si true además deja notificación a ambos.
 */
/** Símbolo exportado `speak`. */
export const speak = async (conversationId: string, text: string, kind: CompanionKind, alert: boolean): Promise<void> => {
	const layaId = await layaUserId();
	const conv = await orm().select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
	const row = conv[0] as unknown as { aId?: string; bId?: string } | undefined;
	if (!row?.aId || !row?.bId) return;
	await orm().insert(postMessages).values({ contextType: 'directo', contextId: conversationId, authorId: layaId, body: text });
	await orm().update(conversations).set({ lastMessageAt: sql`now()` }).where(eq(conversations.id, conversationId));
	await orm().insert(conversationState).values([
		{ conversationId, userId: row.aId, hidden: false },
		{ conversationId, userId: row.bId, hidden: false }
	]).onConflictDoNothing();
	try {
		const { publish } = await import('../../../api/modules/events/index.ts');
		await publish(row.aId, { type: 'mensaje', datos: { conversacion_id: conversationId, de_laya: true, cuerpo: text } });
		await publish(row.bId, { type: 'mensaje', datos: { conversacion_id: conversationId, de_laya: true, cuerpo: text } });
	} catch { /* el mensaje ya quedó */ }
	if (alert) {
		for (const target of [row.aId, row.bId]) {
			try {
				await notify({ destinatario: target, type: 'mensaje_directo', actor: layaId, objectType: 'conversacion', objectId: conversationId, agrupaKey: `laya:${conversationId}:${kind}` });
			} catch { /* secundaria */ }
		}
	}
};

/** Marca un juicio como ya dicho en voz alta (no repite el aviso). */
const markSurfaced = async (juicioId: string, content: Record<string, unknown>): Promise<void> => {
	await orm().update(chatJuicios).set({ content: { ...content, surfaced: true } }).where(eq(chatJuicios.id, juicioId));
};

/** Último juicio no dicho de la conversación (el más reciente primero). */
const latestUnsurfaced = async (conversationId: string): Promise<{ id: string; kind: string; severity: string; content: Record<string, unknown> } | null> => {
	const rows = await orm()
		.select({ id: chatJuicios.id, kind: chatJuicios.kind, severity: chatJuicios.severity, content: chatJuicios.content })
		.from(chatJuicios)
		.where(and(eq(chatJuicios.contextType, 'directo'), eq(chatJuicios.contextId, conversationId)))
		.orderBy(desc(chatJuicios.createdAt))
		.limit(8);
	for (const r of rows) {
		const c = (r.content ?? {}) as Record<string, unknown>;
		if (!c['surfaced']) return { id: r.id, kind: r.kind, severity: r.severity, content: c };
	}
	return null;
};

/**
 * Responde una mención @laya (resumen, acuerdos, ayuda o charla cotidiana).
 * @param conversationId Conversación directa.
 * @param body Mensaje que la menciona.
 */
/** Símbolo exportado `answerMention`. */
export const answerMention = async (conversationId: string, body: string): Promise<void> => {
	const low = body.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
	if (new RegExp('resum|summary|que paso|poneme al dia').test(low)) {
		const recent = await recentTexts(conversationId, 15);
		if (!recent.length) {
			await speak(conversationId, 'Todavía no hay nada que resumir, recién arrancan.', 'resumen', false);
			return;
		}
		const flat = recent.map((m) => `${m.author}: ${m.body.slice(0, 200)}`).join('\n');
		const out = await generateCompanion(
			'Sos Laya, compañera del barrio. Resumís charlas en 2-4 frases cortas, rioplatense, solo hechos.',
			`Resumí esta charla:\n${flat}`
		);
		await speak(conversationId, out ?? 'Hablan de un intercambio entre vecinos; pedime "acuerdos" si querés lo pactado.', 'resumen', false);
		return;
	}
	if (new RegExp('acuerdo|acordaron|cerraron|pactaron|constancia').test(low)) {
		const rows = await orm()
			.select({ content: chatJuicios.content })
			.from(chatJuicios)
			.where(and(eq(chatJuicios.contextType, 'directo'), eq(chatJuicios.contextId, conversationId), eq(chatJuicios.kind, 'operacion')))
			.orderBy(desc(chatJuicios.createdAt))
			.limit(5);
		if (!rows.length) {
			await speak(conversationId, 'No registré ningún acuerdo todavía. Cuando cierren algo lo dejo anotado acá.', 'acuerdos', false);
			return;
		}
		const items = rows.map((r) => `- ${(r.content as Record<string, unknown>)['text'] ?? 'acuerdo'}`.slice(0, 120)).join('\n');
		await speak(conversationId, `Lo pactado hasta ahora:\n${items}`, 'acuerdos', false);
		return;
	}
	if (new RegExp('ayuda|help|comandos|que podes|quien sos').test(low)) {
		await speak(conversationId, 'Soy Laya. Mencioname con @laya y pido: "resumí", "acuerdos", o charlamos. Me apago con el interruptor del chat o en Ajustes.', 'ayuda', false);
		return;
	}
	const recent = await recentTexts(conversationId, 6);
	const flat = recent.map((m) => `${m.author}: ${m.body.slice(0, 160)}`).join('\n');
	const out = await generateCompanion(
		'Sos Laya, vecina copada y breve (1-2 frases, rioplatense). Acompañás charlas cotidianas entre amigos: opinás, celebrás, tirás ideas. Nunca decís que sos IA.',
		`Charla:\n${flat}\nRespondé al último mensaje como Laya:`
	);
	if (out) await speak(conversationId, out, 'casual', false);
};

/**
 * Habla por iniciativa propia solo si hay algo que valga la pena (alerta o cierre).
 * @param conversationId Conversación directa.
 */
export const proactive = async (conversationId: string): Promise<void> => {
	const pending = await latestUnsurfaced(conversationId);
	if (!pending) return;
	if (pending.kind === 'alerta') {
		const text = (pending.content['text'] as string | undefined ?? '').slice(0, 160);
		await speak(conversationId, `Che, ojo: esto me suena a estafa (${text}). No transfieran nada sin verse en persona y en un lugar público.`, 'alerta', true);
		await markSurfaced(pending.id, pending.content);
		return;
	}
	if (pending.kind === 'operacion') {
		await speak(conversationId, 'Parece que cerraron. Si quieren, lo dejo anotado: díganme "acuerdos" cuando lo necesiten.', 'cierre', false);
		await markSurfaced(pending.id, pending.content);
	}
};

/**
 * Símbolo exportado `companionTouch`. Tras cada directo: juzga en silencio y,
 * si está permitida, la compañera habla (mención o iniciativa propia).
 * @param conversationId Conversación directa.
 * @param authorId Quien escribió.
 * @param body Texto del mensaje.
 */
/** Símbolo exportado `companionTouch`. */
export const companionTouch = async (conversationId: string, authorId: string, body: string): Promise<void> => {
	try {
		if (authorId === (await layaUserId())) return;
	} catch { /* sigue igual */ }
	await touchChat(conversationId, authorId, body);
	if (!(await companionAllowed(conversationId))) return;
	if (/@laya\b/i.test(body)) {
		await answerMention(conversationId, body);
		return;
	}
	await proactive(conversationId);
};
