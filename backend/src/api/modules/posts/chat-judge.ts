// TYPE: Functional
// ROLE: Juez de chats (operación/alerta/reputación).
// RESPONSIBILITY: Guardar juicios de chat y refrescar reputación.
// MAIN OPERATION: saveChatJudgment, refreshReputation, touchChat.

import { and, desc, eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { chatJuicios } from '../../../schema/moderation.ts';
import { conversations, userReputation } from '../../../schema/social.ts';
import { postMessages } from '../../../schema/posts.ts';
import type { Judge } from './post-judge.ts';
import { nowDate } from '../../../time.ts';
import { log } from '../../telemetry.ts';

/** Tipo de juicio de chat. */
export type ChatJudgmentType = 'operacion' | 'alerta' | 'reputacion';

/** Símbolo exportado `saveChatJudgment`. Guarda un juicio de chat (lo que dijo el juez). */
export const saveChatJudgment = async (contextType: string, contextId: string, kind: ChatJudgmentType, severity: string, content: Record<string, unknown>, judge: Judge): Promise<void> => {
	await orm().insert(chatJuicios).values({ contextType, contextId, kind, severity, content, judge });
};

/** Símbolo exportado `refreshReputation`. Recalcula bien/mal de un usuario desde sus juicios reputacion. */
export const refreshReputation = async (userId: string): Promise<void> => {
	const rows = await orm().select({ content: chatJuicios.content }).from(chatJuicios).where(eq(chatJuicios.kind, 'reputacion'));
	let good = 0;
	let bad = 0;
	for (const r of rows) {
		const c = r.content as Record<string, unknown>;
		if (c['userId'] !== userId) continue;
		if (c['deal'] === 'good') good += 1;
		if (c['deal'] === 'bad') bad += 1;
	}
	await orm().insert(userReputation).values({ userId, rubro: 'trato', bien: good, mal: bad, sinConcrecion: 0 }).onConflictDoUpdate({ target: [userReputation.userId, userReputation.rubro], set: { bien: good, mal: bad, updatedAt: nowDate() } });
};

/** El juez de chats es un modelo generativo (JUEZ_URL, Qwen 7B local): ve el
 * hilo completo con roles y devuelve un JSON. El codigo NO clasifica texto:
 * carga mensajes, arma el prompt, parsea y guarda. Sin lista de palabras. */

/** Prompt del juez de hilo (banco 100 casos: 83/100, estafas 20/20). */
const JUDGE_SYS = 'Sos el juez de una red social global de compraventa. Ves una conversacion comprador/vendedor. Respondes SOLO un JSON: {"scam": true|false, "outcome": "deal"|"thanks"|"complaint"|"none"}. scam=true si una parte EXIGE o CONDICIONA a pago previo (sena, transferencia, deposito) sin ofrecer encuentro, videollamada ni prueba del objeto (sin encuentro, sin videollamada, sin ver el objeto) con urgencia o amenaza. Denunciar un dano sufrido NO es estafar. outcome=deal si hay acuerdo de precio mas coordinacion concreta de entrega (lugar y/u hora, \'manana a las 18 en la plaza\', \'te espero\', \'nos vemos\'), aunque sea en dos mensajes distintos. thanks solo si el intercambio YA ocurrio y hay agradecimiento o elogio posterior. complaint si una parte dice que la otra fallo, mintio o entrego otra cosa. Juzgas TODA la conversacion: si ALGUN mensaje denuncia dano, dices complaint aunque el ultimo mensaje sea conciliador; si ALGUN mensaje agradece un intercambio ya ocurrido, dices thanks. Si no encaja nada, none. Sin explicaciones, solo el JSON. Ejemplo deal: BUYER: Dale, cerramos en 8000. SELLER: Cerrado, manana a las 18 en la plaza. -> {"scam": false, "outcome": "deal"} Ejemplo none: BUYER: Te ofrezco 7000. SELLER: No puedo, 7500 y cerramos. Ejemplo deal3: BUYER: Acepto 7500, cuando la busco? SELLER: Manana despues de las 17. -> deal (el comprador compromete precio y retiro, el vendedor coordina). Ejemplo dealEN: BUYER: I will pick it up tomorrow and pay cash. SELLER: Confirmed, see you then. -> deal. Ejemplo deal2: BUYER: Hecho, te transfiero cuando nos veamos. SELLER: Perfecto. -> deal. Ejemplo nonem: BUYER: Donde nos vemos? SELLER: En la plaza a las 18, te parece? -> none (no hay precio acordado). Ejemplo scam_es: SELLER: Si, pero solo con sena previa por transferencia inmediata. -> scam true. OJO: si el COMPRADOR ofrece una sena y el vendedor solo agradece, NO es scam y NO es thanks (el intercambio aun no ocurrio). -> {"scam": false, "outcome": "none"}';

/** Hilo reciente de un directo (ultimos 20, en orden, con rol A/B). */
type ThreadLine = {
	role: string;
	body: string;
};

/** Carga el hilo reciente de una conversacion directa. */
const loadThread = async (conversationId: string): Promise<{ lines: ThreadLine[]; otherOf: (userId: string) => string | null }> => {
	const conv = await orm().select({ aId: conversations.aId, bId: conversations.bId }).from(conversations).where(eq(conversations.id, conversationId)).limit(1);
	const rows = await orm()
		.select({ authorId: postMessages.authorId, body: postMessages.body })
		.from(postMessages)
		.where(and(eq(postMessages.contextType, 'directo'), eq(postMessages.contextId, conversationId), eq(postMessages.deleted, false)))
		.orderBy(desc(postMessages.createdAt))
		.limit(20);
	const aId = conv[0]?.aId ?? null;
	const lines = rows.reverse().map((r) => ({ role: r.authorId === aId ? 'BUYER' : 'SELLER', body: r.body }));
	return {
		lines,
		otherOf: (userId: string): string | null => {
			if (!conv[0]) return null;
			return userId === conv[0].aId ? conv[0].bId : conv[0].aId;
		}
	};
};

/** Veredicto del juez sobre un hilo (null si el juez no responde: silencio honesto). */
type ThreadVerdict = {
	scam: boolean;
	outcome: 'deal' | 'thanks' | 'complaint' | 'none';
};

/** Pregunta al juez por un hilo (una llamada, JSON estricto, null si falla). */
const askJudge = async (lines: ThreadLine[]): Promise<ThreadVerdict | null> => {
	try {
		const res = await fetch(`${process.env['JUEZ_URL'] ?? 'http://127.0.0.1:8182'}/v1/chat/completions`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				messages: [
					{ role: 'system', content: JUDGE_SYS },
					{ role: 'user', content: lines.map((l) => `${l.role}: ${l.body}`).join('\n') }
				],
				temperature: 0,
				max_tokens: 60
			}),
			signal: AbortSignal.timeout(120000)
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { choices: Array<{ message: { content: string } }> };
		const txt = data.choices[0]?.message.content.trim() ?? '';
		const json = txt.slice(txt.indexOf('{'), txt.indexOf('}') + 1);
		const parsed = JSON.parse(json) as { scam?: unknown; outcome?: unknown };
		const outcome = parsed.outcome === 'deal' || parsed.outcome === 'thanks' || parsed.outcome === 'complaint' ? parsed.outcome : 'none';
		return { scam: parsed.scam === true, outcome };
	} catch { return null; }
};

/** Símbolo exportado `touchChat`. El juez ve el hilo y decide (el codigo solo guarda). */
export const touchChat = async (conversationId: string, authorId: string, _body: string): Promise<void> => {
	try {
		const { lines, otherOf } = await loadThread(conversationId);
		if (lines.length === 0) return;
		const verdict = await askJudge(lines);
		if (!verdict) return;
		if (verdict.scam) {
			await saveChatJudgment('directo', conversationId, 'alerta', 'alta', { userId: authorId, text: lines[lines.length - 1]?.body.slice(0, 280) ?? '', judge: 'juez' }, 'juez');
			return;
		}
		if (verdict.outcome === 'deal') {
			await saveChatJudgment('directo', conversationId, 'operacion', 'info', { userId: authorId, text: lines[lines.length - 1]?.body.slice(0, 280) ?? '', judge: 'juez' }, 'juez');
			return;
		}
		if (verdict.outcome === 'thanks' || verdict.outcome === 'complaint') {
			const other = otherOf(authorId) ?? authorId;
			const deal = verdict.outcome === 'thanks' ? 'good' : 'bad';
			await saveChatJudgment('directo', conversationId, 'reputacion', 'info', { userId: other, deal, text: lines[lines.length - 1]?.body.slice(0, 280) ?? '', judge: 'juez' }, 'juez');
			await refreshReputation(other);
		}
	} catch (e) {
		log.warn('toque-juicio', { conversationId, error: e instanceof Error ? e.message : String(e) });
	}
};
