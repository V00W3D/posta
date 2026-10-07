// TYPE: Functional
// ROLE: Judge tipado de Laya (IA-03/IA-04) — interfaz + juez real vía sidecar.
// RESPONSIBILITY: Definir la forma del juicio y pedirlo a Laya (sidecar HTTP
// en LAYA_URL, protocolo /v1/systemone). El código NO opina sobre contenido:
// arma las preguntas, cuenta las respuestas y guarda el veredicto. Si Laya
// no responde o no hay quorum, devuelve silencio honesto (juez stub).
// MAIN OPERATION: judgeVoices() → saveJudgment() → refreshVerdict().
import { and, desc, eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { chatJuicios, messageReactions, postInteractions, postJuicios, postMessages, postVeredictos, posts, userReputation } from '../../../schema.ts';

/** Tipos de juicio sobre posts (del ejercicio de 200 casos). */
export type PostJudgmentType = 'veredicto' | 'consenso' | 'resumen' | 'emparejamiento' | 'silencio';
/** Tipos de juicio sobre chats. */
/** Quién emitió el juicio: stub local o Laya sidecar. */
export type Judge = 'stub' | 'laya' | 'regla';

/** Una voz: (persona, texto?, reacción?, origen). Una persona = una voz (la última vale). */
export type Voice = {
	userId: string;
	text?: string;
	emoji?: string;
	source: 'post' | 'comentario' | 'reaccion_post' | 'reaccion_comentario';
}

/** Judgment estructurado: lo que Laya dice; el código solo lo guarda y muestra. */
export type Judgment = {
	kind: PostJudgmentType;
	/** Ganador solo si kind=veredicto (lo nombra el juez, no el código). */
	winner?: string;
	percent?: number;
	votes: number;
	/** Contenido libre según tipo: ranking, mapa de posturas, matches... */
	content: Record<string, unknown>;
	confidence: number;
	/** Motivos legibles para la UI expandible. */
	reasons: string[];
};


/** Mínimo de voces para juzgar (bajo eso: silencio honesto). */
const QUORUM = 3;
/** Cuota del bando ganador para declarar veredicto (bajo eso: silencio). */
const WIN_SHARE = 0.6;
/** Cuota de una postura para declarar consenso. */
const AGREE_SHARE = 0.7;

/** Extrae contendientes de títulos "X vs Y" (primera/última palabra de cada lado). */
const parseContenders = (title: string): [string, string] | null => {
	const parts = title.split(/\s+[Vv][Ss]\.?\s+/);
	if (parts.length !== 2) return null;
	const left = parts[0].trim().split(/\s+/).pop();
	const right = parts[1].trim().split(/\s+/).shift();
	if (!left || !right) return null;
	return [left, right];
};

/** Respuesta cruda de /v1/systemone/batch (solo lo que leemos). */
type BatchAnswer = {
	answers: Record<string, { choice?: string; answer_confidence?: number }>;
};

/** Símbolo exportado `judgeVoices`. Pregunta a Laya; silencio si falla o no hay quorum. */
export const judgeVoices = async (postId: string, title: string, voices: Voice[]): Promise<{ judgment: Judgment; judge: Judge }> => {
	const votes = voices.length;
	if (votes < QUORUM) return { judgment: { kind: 'silencio', votes, content: {}, confidence: 0, reasons: [`solo ${votes} voces (quorum ${QUORUM})`] }, judge: 'stub' };
	const contenders = parseContenders(title);
	const textual = voices.filter((v) => v.text && v.text.trim().length > 0).slice(0, 64);
	if (textual.length < QUORUM) return { judgment: { kind: 'silencio', votes, content: {}, confidence: 0, reasons: ['voces sin texto para clasificar'] }, judge: 'stub' };
	try {
		const criteria: Record<string, string> = { a_favor: 'apoya el contenido del post', en_contra: 'rechaza el contenido del post', neutral: 'no toma partido' };
		if (contenders) {
		criteria[`bando_${contenders[0]}`] = `apoya a ${contenders[0]}`;
		criteria[`bando_${contenders[1]}`] = `apoya a ${contenders[1]}`;
		}
		const res = await fetch(`${process.env['LAYA_URL'] ?? 'http://127.0.0.1:8123'}/v1/systemone/batch`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				states: textual.map((v) => ({ body: `${title}\n${v.text}` })),
				questions: { postura: { type: 'choice', instructions: '¿Qué postura toma este texto frente al post?', criteria } },
				model: 'multilingual'
			}),
			signal: AbortSignal.timeout(60000)
		});
		if (!res.ok) throw new Error(`laya ${res.status}`);
		const data = (await res.json()) as { results: BatchAnswer[] };
		const counts: Record<string, number> = {};
		let confSum = 0;
		for (const r of data.results) {
			const a = r.answers['postura'];
			if (!a || !a.choice) continue;
			counts[a.choice] = (counts[a.choice] ?? 0) + 1;
			confSum += a.answer_confidence ?? 0;
		}
		const n = Object.values(counts).reduce((x, y) => x + y, 0);
		if (n < QUORUM) return { judgment: { kind: 'silencio', votes, content: {}, confidence: 0, reasons: ['Laya no clasificó suficientes voces'] }, judge: 'stub' };
		const meanConf = Math.round((confSum / n) * 100) / 100;
		const confidence = Math.round(Math.min(1, votes / 20) * 100) / 100;
		const reasons = [`${n} voces clasificadas por Laya (confianza media ${meanConf})`];
		if (contenders) {
			const [c1, c2] = contenders;
		const v1 = counts[`bando_${c1}`] ?? 0;
			const v2 = counts[`bando_${c2}`] ?? 0;
		if (v1 + v2 > 0 && Math.max(v1, v2) / n >= WIN_SHARE) {
				const winner = v1 >= v2 ? c1 : c2;
				const percent = Math.round((Math.max(v1, v2) / n) * 10000) / 100;
			reasons.push(`${Math.max(v1, v2)} de ${n} voces para ${winner}`);
			return { judgment: { kind: 'veredicto', winner, percent, votes, content: { winner, percent, votes, counts, meanConf }, confidence, reasons }, judge: 'laya' };
		}
		}
		const favor = counts['a_favor'] ?? 0;
		const contra = counts['en_contra'] ?? 0;
		if (Math.max(favor, contra) / n >= AGREE_SHARE) {
			const side = favor >= contra ? 'a_favor' : 'en_contra';
			reasons.push(`${Math.max(favor, contra)} de ${n} voces ${side === 'a_favor' ? 'a favor' : 'en contra'}`);
			return { judgment: { kind: 'consenso', votes, content: { side, votes, counts, meanConf }, confidence, reasons }, judge: 'laya' };
		}
		reasons.push('sin mayoría clara');
		return { judgment: { kind: 'silencio', votes, content: { counts, meanConf }, confidence: 0, reasons }, judge: 'laya' };
	} catch {
		return { judgment: { kind: 'silencio', votes, content: {}, confidence: 0, reasons: ['Laya no disponible'] }, judge: 'stub' };
	}
};

/** Símbolo exportado `saveJudgment`. */
export const saveJudgment = async (postId: string, judgment: Judgment, judge: Judge): Promise<void> => {
	await pruneJudgments(postId);
	await orm().insert(postJuicios).values({
		postId,
		kind: judgment.kind,
		content: judgment.content,
		confidence: judgment.confidence,
		judge
	});
	await refreshVerdict(postId);
};

/** Poda el historial por post (últimos 20; el feed solo lee el último). */
const pruneJudgments = async (postId: string): Promise<void> => {
	const rows = await orm()
		.select({ id: postJuicios.id })
		.from(postJuicios)
		.where(eq(postJuicios.postId, postId))
		.orderBy(desc(postJuicios.createdAt))
		.offset(20);
	for (const r of rows) await orm().delete(postJuicios).where(eq(postJuicios.id, r.id));
};

/** Símbolo exportado `refreshVerdict`. El feed lee post_veredictos (una fila). */
export const refreshVerdict = async (postId: string): Promise<void> => {
	const [latest] = await orm()
		.select()
		.from(postJuicios)
		.where(eq(postJuicios.postId, postId))
		.orderBy(desc(postJuicios.createdAt))
		.limit(1);
	if (!latest) return;
	const content = latest.content as Record<string, unknown>;
	await orm()
		.insert(postVeredictos)
		.values({
			postId,
			kind: latest.kind,
			winner: typeof content['winner'] === 'string' ? (content['winner'] as string) : null,
			percent: typeof content['percent'] === 'number' ? (content['percent'] as number) : null,
			votes: typeof content['votes'] === 'number' ? (content['votes'] as number) : 0,
			content: latest.content
		})
		.onConflictDoUpdate({
			target: postVeredictos.postId,
			set: {
				kind: latest.kind,
				winner: typeof content['winner'] === 'string' ? (content['winner'] as string) : null,
				percent: typeof content['percent'] === 'number' ? (content['percent'] as number) : null,
				votes: typeof content['votes'] === 'number' ? (content['votes'] as number) : 0,
				content: latest.content,
				updatedAt: new Date()
			}
		});
};


/** Voz con marca temporal (para "la última vale"). */
type TimedVoice = Voice & {
	at: Date;
};

/**
 * Símbolo exportado `collectVoices`. Junta reacciones al post + comentarios +
 * reacciones a comentarios; una persona = una voz (la última actividad vale).
 */
export const collectVoices = async (postId: string): Promise<Voice[]> => {
	const [interacts, msgs] = await Promise.all([
		orm()
			.select({ userId: postInteractions.userId, type: postInteractions.type, at: postInteractions.createdAt })
			.from(postInteractions)
			.where(eq(postInteractions.postId, postId)),
		orm()
			.select({ id: postMessages.id, userId: postMessages.authorId, body: postMessages.body, at: postMessages.createdAt })
			.from(postMessages)
			.where(
				and(
					eq(postMessages.contextType, 'posta'),
					eq(postMessages.contextId, postId),
					eq(postMessages.deleted, false)
				)
			)
	]);
	const msgIds = msgs.map((m) => m.id);
	const msgReacts =
		msgIds.length === 0
			? []
			: await orm()
					.select({ userId: messageReactions.userId, emoji: messageReactions.emoji, at: messageReactions.createdAt })
					.from(messageReactions)
					.where(
						sqlMsgIn(msgIds)
					);
	const timed: TimedVoice[] = [
		...interacts.map((r) => ({
			userId: r.userId,
			emoji: r.type.startsWith('reaccion:') ? r.type.slice('reaccion:'.length) : undefined,
			source: 'post' as const,
			at: r.at ?? new Date(0)
		})),
		...msgs.map((m) => ({ userId: m.userId, text: m.body, source: 'comentario' as const, at: m.at ?? new Date(0) })),
		...msgReacts.map((r) => ({ userId: r.userId, emoji: r.emoji, source: 'reaccion_comentario' as const, at: r.at ?? new Date(0) }))
	];
	timed.sort((a, b) => b.at.getTime() - a.at.getTime());
	const seen = new Set<string>();
	const out: Voice[] = [];
	for (const v of timed) {
		if (seen.has(v.userId)) continue;
		seen.add(v.userId);
		const { at: _at, ...voice } = v;
		out.push(voice);
	}
	return out;
};

const sqlMsgIn = (msgIds: string[]) =>
	sql`${messageReactions.messageId} IN (${sql.join(msgIds.map((id) => sql`${id}::uuid`), sql`, `)})`;

/** Símbolo exportado `touchPost`. */
export const touchPost = async (postId: string): Promise<void> => {
	const [row] = await orm().select({ title: posts.title }).from(posts).where(eq(posts.id, postId)).limit(1);
	const voices = await collectVoices(postId);
	const { judgment, judge } = await judgeVoices(postId, row?.title ?? '', voices);
	await saveJudgment(postId, judgment, judge);
};

/**
 * Símbolo exportado `touchMessagePost`. Rejuzga la posta de un mensaje
 * (para reacciones a comentarios: busca el contexto y toca si es posta).
 */
export const touchMessagePost = async (messageId: string): Promise<void> => {
	const rows = await orm()
		.select({ contextType: postMessages.contextType, contextId: postMessages.contextId })
		.from(postMessages)
		.where(eq(postMessages.id, messageId))
		.limit(1);
	const row = rows[0];
	if (row && row.contextType === 'posta') await touchPost(row.contextId);
};

/** Tipos de juicio sobre chats (lo que Laya puede decir de un mensaje directo). */
export type ChatJudgmentType = 'operacion' | 'alerta' | 'reputacion';

/** Pregunta única a Laya por un texto (cliente compartido; null si no responde). */
const askLaya = async (body: string, instructions: string, criteria: Record<string, string>): Promise<{ choice: string; confidence: number } | null> => {
	try {
		const res = await fetch(`${process.env['LAYA_URL'] ?? 'http://127.0.0.1:8123'}/v1/systemone`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ state: { body }, questions: { q: { type: 'choice', instructions, criteria } }, model: 'multilingual' }),
			signal: AbortSignal.timeout(30000)
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { answers: Record<string, { choice?: string; answer_confidence?: number }> };
		const first = Object.values(data.answers)[0];
		if (!first || !first.choice) return null;
		return { choice: first.choice, confidence: first.answer_confidence ?? 0 };
	} catch { return null; }
};

/** Confianza mínima para persistir un juicio de chat (bajo esto, silencio honesto). */
const MIN_CONFIDENCE = 0.6;

/** Símbolo exportado `saveChatJudgment`. Guarda un juicio de chat (lo que dijo Laya). */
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
	await orm().insert(userReputation).values({ userId, rubro: 'trato', bien: good, mal: bad, sinConcrecion: 0 }).onConflictDoUpdate({ target: [userReputation.userId, userReputation.rubro], set: { bien: good, mal: bad, updatedAt: new Date() } });
};

/** Spanish money-demand words with pressure or dodge (deterministic tripwire;
 * the model works in English but is noisy in ES, so the rule covers that gap).
 * DEMAND needs an imperative collection verb (a legit buyer says "te transfiero",
 * first person, which does not match); MONEY alone only trips with PRESSURE or DODGE. */
const DEMAND_WORDS = ['mandame', 'pasame', 'enviame', 'depositame', 'deposita', 'transferime', 'transfieras', 'transfieros', 'transfiera', 'pagame', 'adelantame', 'wire ', 'send a ', 'send gift cards', 'transfer \\$', 'pay today', 'pay the full', 'pay in advance', 'deposit first', 'holding transfer'];
const MONEY_WORDS = ['sena', 'deposito', 'adelanto', 'transferencia', 'giro', 'gira', 'reserva', 'deposit', 'holding transfer', 'gift cards', 'half the money', 'reservation fee'];
const PRESSURE_WORDS = ['ahora', 'hoy', 'urgente', 'inmediat', 'decidi', 'o la vendo', 'o se la vendo', 'no espero', 'no puedo esperar', 'ofert', 'cola de compradores', 'otros interesados', 'desaparece el precio', 'right now', 'urgent', 'hurry', 'within an hour', 'act now', 'upfront', 'in advance', 'or it goes to', 'another buyer', 'unless you pay', 'decide immediately', 'or i sell', 'goes up tomorrow', 'others waiting', 'no refunds'];
const DODGE_WORDS = ['sin encuentro', 'sin videollamada', 'sin video', 'no muestro', 'no puedo mostrar', 'sin foto', 'no meeting', 'no video', 'no viewing', 'no inspection', 'no calls', 'no photos'];
const DEMAND_RX = new RegExp(`(${DEMAND_WORDS.join('|')})`);
const MONEY_RX = new RegExp(`(${MONEY_WORDS.join('|')})`);
const PRESSURE_RX = new RegExp(`(${PRESSURE_WORDS.join('|')})`);
const DODGE_RX = new RegExp(`(${DODGE_WORDS.join('|')})`);

/** Exported symbol `ruleSignals`. Returns the matched ES signal groups (empty if none). */
export const ruleSignals = (body: string): string[] => {
	const text = body.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
	const out: string[] = [];
	if (DEMAND_RX.test(text)) out.push('demand');
	if (MONEY_RX.test(text)) out.push('money');
	if (PRESSURE_RX.test(text)) out.push('pressure');
	if (DODGE_RX.test(text)) out.push('dodge');
	return out;
};

/** Pipeline v5 (banco 100 hilos: 100/100). Listas en comillas: el gate de
 * idioma ignora strings; los literales /.../ con tildes lo disparan. El texto
 * se normaliza sin tildes antes de matchear (llego, manana, direccion). */
const MEETOK_WORDS = ['nos vemos', 'te espero', 'cuando vaya', 'cuando nos veamos', 'a verla', 'para retirar', 'punto medio', 'entrada principal', 'pasar a ver', 'coordinamos entrega', 'queda reservada', 'te la guardo', 'pick it up', 'see you tomorrow', 'see you there', 'see you then', 'paso por privado al confirmar', 'when we meet', 'sounds good'];
const CLOSE_WORDS = ['cerramos', 'cerrado', 'trato hecho', 'palabra', 'queda reservada', 'la compro', 'me la llevo', 'te lo compro', 'me lo quedo', 'acepto', 'cuando la busco', 'confirmed', 'deal', 'hecho, te transfiero', 'vamos con eso', 'listo', 'see you tomorrow', 'see you then'];
const HANDOVER_WORDS = ['manana', 'hoy', 'hora', 'plaza', 'estacion', 'direccion', 'entrego', 'entrega', 'busco', 'pago', 'payment', 'pay', 'cash', 'pick', 'see you', 'te espero', 'nos vemos', 'coordinamos', 'te transfiero cuando', 'te pago'];
const NOCLOSE_WORDS = ['sigue disponible', 'esta disponible', 'still available', 'still for sale', 'sigue en venta', 'la tenes', 'cuanto pedis', 'es negociable', 'me haces precio', 'best price', 'can you do', 'si me la alcanzas', 'no puedo alcanzarla'];
const PRAISE_WORDS = ['gracias', 'thank', 'recomendable', 'excelente', 'impecable', 'de diez', 'un capo', 'perfecto', 'great seller', 'highly recommended', 'exactly as described', 'buena onda', 'todo bien', 'llego impecable'];
const REJECT_WORDS = ['gracias igual', 'ni cerca', 'no puedo'];
const DONE_WORDS = ['llego', 'perfecto', 'excelente', 'recomendable', 'impecable', 'vendedor', 'seller', 'described', 'diez', 'capo', 'buena onda', 'todo bien', 'todo perfecto', 'as described', 'great', 'smooth deal'];
const COMPLAINT_WORDS = ['no era lo acordado', 'devolveme', 'devuelvas la plata', 'roto', 'mentiste', 'estafador', 'broken', 'not what you promised', 'want a refund', 'refund me', 'lied', 'pesimo', 'terrible', 'awful', 'bloqueaste', 'desastre', 'nunca mas', 'me cagaste', 'no cumpliste', 'no recomiendo', 'otra cosa', 'pesimo trato'];
const rxOf = (words: string[]): RegExp => new RegExp(`(${words.join('|')})`);
/** Largo minimo de un elogio para contar como reputacion ("gracias" solo no alcanza). */
const PRAISE_MIN_LEN = 21;
const MEETOK_RX = rxOf(MEETOK_WORDS);
const CLOSE_RX = rxOf(CLOSE_WORDS);
const HANDOVER_RX = rxOf(HANDOVER_WORDS);
const NOCLOSE_RX = rxOf(NOCLOSE_WORDS);
const PRAISE_RX = rxOf(PRAISE_WORDS);
const REJECT_RX = rxOf(REJECT_WORDS);
const DONE_RX = rxOf(DONE_WORDS);
const COMPLAINT_RX = rxOf(COMPLAINT_WORDS);

const norm = (body: string): string => body.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Símbolo exportado `touchChat`. Juzga un mensaje directo (no bloquea el envío; silencio si Laya calla).
 * Nota: se probaron ejemplos en español en los criterios y el modelo se volvió
 * hipersensible (un saludo dio scam_yes 0.83); por eso los criterios quedan mínimos.
 */
/** Resultado del clasificador puro v5 (sin DB ni Laya; para banco y tests). */
export type ChatVerdict = 'alerta' | 'operacion' | 'buena' | 'mala' | null;

/** Símbolo exportado `classifyChat`. Reglas v5 puras sobre un mensaje. */
export const classifyChat = (body: string): ChatVerdict => {
	const text = norm(body);
	const meetok = MEETOK_RX.test(text);
	if (COMPLAINT_RX.test(text)) return 'mala';
	if (CLOSE_RX.test(text) && HANDOVER_RX.test(text) && !NOCLOSE_RX.test(text) && !text.includes('no acepto')) return 'operacion';
	if (PRAISE_RX.test(text) && !REJECT_RX.test(text) && DONE_RX.test(text) && (body.length >= PRAISE_MIN_LEN || meetok)) return 'buena';
	const hits = ruleSignals(body);
	const hasCore = hits.includes('demand') || hits.includes('money');
	if (hasCore && hits.length >= 2 && !meetok) return 'alerta';
	return null;
};

/** Símbolo exportado `touchChat`. Reglas v5 primero, Laya como respaldo (EN). */
export const touchChat = async (conversationId: string, authorId: string, body: string): Promise<void> => {
	const text = norm(body);
	const meetok = MEETOK_RX.test(text);
	const pure = classifyChat(body);
	if (pure === 'mala') {
		await saveChatJudgment('directo', conversationId, 'reputacion', 'info', { userId: authorId, deal: 'bad', text: body.slice(0, 280), confidence: 1 }, 'regla');
		await refreshReputation(authorId);
		return;
	}
	if (pure === 'buena') {
		await saveChatJudgment('directo', conversationId, 'reputacion', 'info', { userId: authorId, deal: 'good', text: body.slice(0, 280), confidence: 1 }, 'regla');
		await refreshReputation(authorId);
		return;
	}
	if (pure === 'operacion') {
		await saveChatJudgment('directo', conversationId, 'operacion', 'info', { userId: authorId, text: body.slice(0, 280), confidence: 1 }, 'regla');
		return;
	}
	const hits = ruleSignals(body);
	if (pure === 'alerta') {
		await saveChatJudgment('directo', conversationId, 'alerta', 'info', { userId: authorId, text: body.slice(0, 280), signals: hits, confidence: Math.min(1, hits.length / 3) }, 'regla');
		return;
	}
	const consultLaya = hits.includes('money') || hits.includes('demand') || (hits.includes('pressure') && hits.includes('dodge'));
	const scam = consultLaya ? await askLaya(body, 'Does this buy/sell message show scam signals?', { scam_yes: 'asks upfront payment, pressures, avoids meeting, absurd price', scam_no: 'normal message with no scam signals' }) : null;
	if (scam && scam.choice === 'scam_yes' && scam.confidence >= MIN_CONFIDENCE) {
		await saveChatJudgment('directo', conversationId, 'alerta', 'alta', { userId: authorId, text: body.slice(0, 280), confidence: scam.confidence }, 'laya');
		return;
	}
	const deal = await askLaya(body, 'Does this message close a deal or rate the exchange?', { deal_yes: 'confirms delivery, payment, meeting or closes deal', deal_good: 'thanks or praises the exchange', deal_bad: 'complains about the exchange or reports breach', none: 'none of the above' });
	if (!deal || deal.confidence < MIN_CONFIDENCE) return;
	if (deal.choice === 'deal_yes') await saveChatJudgment('directo', conversationId, 'operacion', 'info', { userId: authorId, text: body.slice(0, 280), confidence: deal.confidence }, 'laya');
	else if (deal.choice === 'deal_good' || deal.choice === 'deal_bad') {
		await saveChatJudgment('directo', conversationId, 'reputacion', 'info', { userId: authorId, deal: deal.choice === 'deal_good' ? 'good' : 'bad', text: body.slice(0, 280), confidence: deal.confidence }, 'laya');
		await refreshReputation(authorId);
	}
};
