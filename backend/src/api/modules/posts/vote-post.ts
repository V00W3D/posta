// TYPE: Functional
// ROLE: Endpoints de encuesta/quiz (votar y ver resultados por bloque).
// RESPONSIBILITY: Validar bloque poll del doc, guardar votos y devolver conteos.
// MAIN OPERATION: votePoll reemplaza mis votos del bloque; pollResults cuenta por opción.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { and, eq, sql } from 'drizzle-orm';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { activePostById } from './feed-rows.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { orm } from '../../../db.ts';
import { pollVotos } from '../../../schema/posts.ts';
import { canSee } from '../../visibility.ts';
import { nowMs } from '../../../time.ts';

/** Voted options: indexes 0-7, max 8. */
const OptionList = v.pipe(v.array(v.pipe(v.number(), v.minValue(0), v.maxValue(7))), v.minLength(1), v.maxLength(8));

/** Contrato: vota un bloque poll (reemplaza mis votos de ese bloque). */
export const VotePollContract = {
	path: '/postas/:id/encuesta',
	method: 'POST',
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
		400: 'Datos inválidos',
		401: 'Sin sesión',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'vote option 0',
			sends: { block: 'b1', options: [0] },
			answers: { conteo: [1, 0], mias: [0], total: 1 },
			code: 200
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
		400: 'Datos inválidos',
		401: 'Sin sesión',
		404: 'No encontrado'
	},
	examples: [
		{
			title: 'block results',
			sends: { block: 'b1' },
			answers: { conteo: [1, 0], mias: [0], total: 1 },
			code: 200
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
	if (b.data['closesAt'] && new Date(String(b.data['closesAt'])).getTime() < nowMs()) return null;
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
		const { blockedBetween } = await import('../social/blocks.ts');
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
