// TYPE: Functional
// ROLE: Judge tipado de Laya (IA-03/IA-04) — interfaz + stub.
// RESPONSIBILITY: Definir la forma del juicio (veredicto|consenso|resumen|
// emparejamiento|silencio + operacion|alerta|reputacion en chats) y guardar/
// recachear veredictos. El código NO opina sobre contenido: el stub devuelve
// silencio honesto hasta que Laya (sidecar) se enchufe aquí.
// MAIN OPERATION: judgeVoices() → saveJudgment() → refreshVerdict().
import { and, desc, eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { messageReactions, postInteractions, postJuicios, postMessages, postVeredictos } from '../../../schema.ts';

/** Tipos de juicio sobre posts (del ejercicio de 200 casos). */
export type PostJudgmentType = 'veredicto' | 'consenso' | 'resumen' | 'emparejamiento' | 'silencio';
/** Tipos de juicio sobre chats. */
/** Quién emitió el juicio: stub local o Laya sidecar. */
export type Judge = 'stub' | 'laya';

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


/** Símbolo exportado `judgeVoices`. */
export const judgeVoices = (_voices: Voice[]): Judgment => ({
	kind: 'silencio',
	votes: 0,
	content: {},
	confidence: 0,
	reasons: []
});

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
	const voices = await collectVoices(postId);
	await saveJudgment(postId, judgeVoices(voices), 'stub');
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
