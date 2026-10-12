// TYPE: Functional
// ROLE: Juicio y encuestas: veredicto de la laya y votos por bloque.
// RESPONSIBILITY: Jueces de posta y chat, veredicto público y encuesta/quiz.
// DEFINES: ver marcadores por bloque.
import { extractText, type Doc } from '../../../contracts/doc.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { chatJuicios, postJuicios, postVeredictos } from '../../../schema/moderation.ts';
import { pollVotos, postMessages, posts } from '../../../schema/posts.ts';
import { conversations, messageReactions, postInteractions, userReputation } from '../../../schema/social.ts';
import { msOf, nowDate, nowMs } from '../../../time.ts';
import { assertCanSeeWho } from '../../authz.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, optionalUser, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { log } from '../../telemetry.ts';
import { canSee } from '../../visibility.ts';
import { blockedBetween } from '../social/blocks.ts';
import { activePostById, postDetailById } from './reading.ts';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── post-judge.ts:  Juez de postas (veredicto/consenso/resumen). ──
/** Tipos de juicio sobre posts (del ejercicio de 200 casos). */
export type PostJudgmentType = 'veredicto' | 'consenso' | 'resumen' | 'emparejamiento' | 'silencio';
/** Tipos de juicio sobre chats. */
/** Quién emitió el juicio: stub local o Laya sidecar. */
export type Judge = 'stub' | 'laya' | 'regla' | 'juez';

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
export const judgeVoices = async (postId: string, text: string, voices: Voice[]): Promise<{ judgment: Judgment; judge: Judge }> => {
	const votes = voices.length;
	if (votes < QUORUM) return { judgment: { kind: 'silencio', votes, content: {}, confidence: 0, reasons: [`solo ${votes} voces (quorum ${QUORUM})`] }, judge: 'stub' };
	const contenders = parseContenders(text);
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
				states: textual.map((v) => ({ body: `${text}\n${v.text}` })),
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
				updatedAt: nowDate()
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

/** Símbolo exportado `touchPost`. Nunca rompe: el juicio no tira la operación que lo tocó (A3). */
export const touchPost = async (postId: string): Promise<void> => {
	try {
		const [row] = await orm().select({ doc: posts.doc }).from(posts).where(eq(posts.id, postId)).limit(1);
		const voices = await collectVoices(postId);
		const { judgment, judge } = await judgeVoices(postId, extractText((row?.doc ?? []) as Doc), voices);
		await saveJudgment(postId, judgment, judge);
	} catch (e) {
		log.warn('toque-juicio', { postId, error: e instanceof Error ? e.message : String(e) });
	}
};

/**
 * Símbolo exportado `touchMessagePost`. Rejuzga la posta de un mensaje
 * (para reacciones a comentarios: busca el contexto y toca si es posta).
 */
export const touchMessagePost = async (messageId: string): Promise<void> => {
	try {
		const rows = await orm()
			.select({ contextType: postMessages.contextType, contextId: postMessages.contextId })
			.from(postMessages)
			.where(eq(postMessages.id, messageId))
			.limit(1);
		const row = rows[0];
		if (row && row.contextType === 'posta') await touchPost(row.contextId);
	} catch (e) {
		log.warn('toque-juicio', { messageId, error: e instanceof Error ? e.message : String(e) });
	}
};

/** Tipos de juicio sobre chats (lo que Laya puede decir de un mensaje directo). */

// ── chat-judge.ts:  Juez de chats (operación/alerta/reputación). ──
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

// ── get-verdict.ts:  Endpoint GET /postas/:id/juicio (veredicto público, voces solo autor). ──
/** Contrato: veredicto público; `voces` solo autor o admin (resto 403). */
export const GetVerdictContract = {
	path: '/postas/:id/juicio',
	method: 'GET',
	summary: 'Public verdict; who-said-what only for the author.',
	tags: ['posts'],
	guards: [],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: v.object({ detalle: v.optional(v.string()) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [
		{
			title: 'silencio (stub sin Laya)',
			answers: { tipo: 'silencio' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /postas/:id/juicio.
 * Mount it with `app.route('/', getVerdict)`.
 */
export const getVerdict = defineEndpoint(GetVerdictContract, async (ctx, c) => {
	const id = String(ctx.params['id']);
	const r = await postDetailById(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const [row] = await orm().select().from(postVeredictos).where(eq(postVeredictos.postId, id)).limit(1);
	const [last] = await orm()
		.select()
		.from(postJuicios)
		.where(eq(postJuicios.postId, id))
		.orderBy(desc(postJuicios.createdAt))
		.limit(1);
	const content = ((last?.content ?? row?.content ?? {}) as Record<string, unknown>);
	const reasons = Array.isArray(content['reasons']) ? (content['reasons'] as string[]) : [];
	const body: Record<string, unknown> = {
		kind: row?.kind ?? 'silencio',
		winner: row?.winner ?? null,
		percent: row?.percent ?? null,
		votes: row?.votes ?? 0,
		reasons
	};
	if (ctx.query['detalle'] === 'voces') {
		const me = await optionalUser(c);
		const vid = me?.userId ?? null;
		await assertCanSeeWho(vid, vid === r.author_id);
		const voices = await collectVoices(id);
		const ids = [...new Set(voices.map((voice) => voice.userId))];
		const names =
			ids.length === 0
				? []
				: await orm().select({ id: users.id, username: users.username }).from(users).where(inArray(users.id, ids));
		const byId = new Map(names.map((n) => [n.id, n.username] as const));
		body['voces'] = voices.map((voice) => ({ ...voice, username: byId.get(voice.userId) ?? '?' }));
	}
	return body;
});

// ── vote-post.ts:  Endpoints de encuesta/quiz (votar y ver resultados por bloque). ──
/** Voted options: indexes 0-7, max 8. */
const OptionList = v.pipe(v.array(v.pipe(v.number(), v.minValue(0), v.maxValue(7))), v.minLength(1), v.maxLength(8));

/** Contrato: vota un bloque poll (reemplaza mis votos de ese bloque). */
export const VotePollContract = {
	path: '/postas/:id/encuesta/voto',
	method: 'PUT',
	summary: 'Vote on a poll block.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ block: v.string(), options: OptionList }) }
	],
	O: v.looseObject({ conteo: v.array(v.number()), mias: v.array(v.number()), total: v.number() }),
	outcomes: {
		200: 'Voto registrado',
	},
	examples: [
		{
			title: 'vote option 0',
			sends: { block: 'b1', options: [0] },
			answers: { conteo: [1, 0], mias: [0], total: 1 },
		}
	]
} satisfies Contract;

/** Contrato: conteos y mis votos de un bloque poll. */
export const PollResultsContract = {
	path: '/postas/:id/encuesta',
	method: 'GET',
	summary: 'Poll results for a block.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'query', schema: v.object({ block: v.string() }) }
	],
	O: v.looseObject({ conteo: v.array(v.number()), mias: v.array(v.number()), total: v.number() }),
	outcomes: {
		200: 'Resultados',
	},
	examples: [
		{
			title: 'block results',
			sends: { block: 'b1' },
			answers: { conteo: [1, 0], mias: [0], total: 1 },
		}
	]
} satisfies Contract;

/** Bloque poll del doc con sus opciones (null si no existe o cerró). */
const pollBlockOf = async (postId: string, bloqueId: string) => {
	const post = await activePostById(postId);
	if (!post) return null;
	const doc = (post.doc ?? []) as { id: string; type: string; data: Record<string, unknown> }[];
	const b = doc.find((x) => x.id === bloqueId && x.type === 'poll');
	if (!b) return null;
	const options = (b.data['options'] as unknown[]) ?? [];
	if (b.data['closesAt'] && msOf(b.data['closesAt'] as string) < nowMs()) return null;
	return { post, options: options.length, multiple: b.data['multiple'] === true };
};

/** Verifica que el votante puede ver la posta (autor, visibilidad, bloqueo). */
const assertVisible = async (me: string, post: { author_id: string } & Record<string, unknown>) => {
	const ok = await canSee(me, {
		authorId: post.author_id,
		visibilidad: String(post['visibilidad'] ?? 'publica'),
		grupoId: typeof post['grupo_id'] === 'string' ? (post['grupo_id'] as string) : null
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	if (post.author_id !== me) {
		if (await blockedBetween(me, post.author_id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
};

/** Conteos por opción + mis votos del bloque. */
const resultsOf = async (postId: string, bloqueId: string, me: string, options: number) => {
	const rows = await orm()
		.select({ opcion: pollVotos.opcion, n: sql<number>`count(*)` })
		.from(pollVotos)
		.where(and(eq(pollVotos.postId, postId), eq(pollVotos.bloqueId, bloqueId)))
		.groupBy(pollVotos.opcion);
	const conteo = Array<number>(options).fill(0);
	for (const r of rows) conteo[Number(r.opcion)] = Number(r.n);
	const mine = await orm()
		.select({ opcion: pollVotos.opcion })
		.from(pollVotos)
		.where(and(eq(pollVotos.postId, postId), eq(pollVotos.bloqueId, bloqueId), eq(pollVotos.userId, me)));
	const mias = mine.map((r) => Number(r.opcion)).sort();
	return { conteo, mias, total: conteo.reduce((a, b) => a + b, 0) };
};

/**
 * Ready Hono app answering POST /postas/:id/encuesta.
 * Mount it with `app.route('/', votePoll)`.
 */
export const votePoll = defineEndpoint(VotePollContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const postId = String(ctx.params['id']);
	const bloqueId = String(ctx.body['block']);
	const found = await pollBlockOf(postId, bloqueId);
	if (!found) throw new HTTPException(404, { message: 'No encontrado' });
	await assertVisible(me, found.post);
	let wanted = [...new Set((ctx.body['options'] as number[]).map(Number))].filter((o) => o >= 0 && o < found.options);
	if (wanted.length === 0) throw new HTTPException(400, { message: 'Datos inválidos: opciones: fuera de rango' });
	if (!found.multiple) wanted = [wanted[0]!];
	await orm().delete(pollVotos).where(and(eq(pollVotos.postId, postId), eq(pollVotos.bloqueId, bloqueId), eq(pollVotos.userId, me)));
	for (const o of wanted) await orm().insert(pollVotos).values({ postId, bloqueId, userId: me, opcion: o }).onConflictDoNothing();
	return { status: 200 as const, body: await resultsOf(postId, bloqueId, me, found.options) };
});

/**
 * Ready Hono app answering GET /postas/:id/encuesta.
 * Mount it with `app.route('/', pollResults)`.
 */
export const pollResults = defineEndpoint(PollResultsContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const postId = String(ctx.params['id']);
	const bloqueId = String(ctx.query?.['block'] ?? '');
	const found = await pollBlockOf(postId, bloqueId);
	if (!found) throw new HTTPException(404, { message: 'No encontrado' });
	await assertVisible(me, found.post);
	return { status: 200 as const, body: await resultsOf(postId, bloqueId, me, found.options) };
});
