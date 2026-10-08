// TYPE: Functional
// ROLE: Endpoint GET /cuenta/memoria (la Memoria: veredictos, tratos y reputación propios).
// RESPONSIBILITY: Leer post_veredictos de mis postas, juicios de mis directos y
// mi reputación; si mostrar_memoria está apagado devuelve {enabled:false}.
// MAIN OPERATION: getMemoria answers the contract.
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { extractText, type Doc } from '../../../contracts/doc.ts';
import { orm } from '../../../db.ts';
import { chatJuicios, postVeredictos } from '../../../schema/moderation.ts';
import { conversations, userReputation } from '../../../schema/social.ts';
import { posts } from '../../../schema/posts.ts';
import { users } from '../../../schema/auth.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** Contrato: memoria propia; requiere sesión; apagada = {enabled:false}. */
export const GetMemoriaContract = {
	path: '/cuenta/memoria',
	method: 'GET',
	summary: 'Own memory: my verdicts, deals and reputation.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'apagada', answers: { enabled: false }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/memoria.
 * Mount it with `app.route('/', getMemoria)`.
 */
export const getMemoria = defineEndpoint(GetMemoriaContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const { fetchSettings } = await import('../auth/settings.ts');
	const settings = (await fetchSettings(me)) as { mostrar_memoria?: boolean };
	if (settings.mostrar_memoria !== true) return { enabled: false };

	const veredictoRows = await orm()
		.select({
			postId: posts.id,
			doc: posts.doc,
			kind: postVeredictos.kind,
			winner: postVeredictos.winner,
			percent: postVeredictos.percent,
			votes: postVeredictos.votes
		})
		.from(posts)
		.innerJoin(postVeredictos, eq(postVeredictos.postId, posts.id))
		.where(eq(posts.authorId, me))
		.orderBy(desc(postVeredictos.updatedAt))
		.limit(20);

	const mias = await orm()
		.select({ id: conversations.id, aId: conversations.aId, bId: conversations.bId })
		.from(conversations)
		.where(or(eq(conversations.aId, me), eq(conversations.bId, me)))
		.limit(200);
	const ids = mias.map((c) => c.id);
	const juicios = ids.length === 0
		? []
		: await orm()
			.select()
			.from(chatJuicios)
			.where(and(
				eq(chatJuicios.contextType, 'directo'),
				inArray(chatJuicios.contextId, ids),
				inArray(chatJuicios.kind, ['operacion', 'alerta'])
			))
			.orderBy(desc(chatJuicios.createdAt))
			.limit(20);
	const otros = [...new Set(mias.map((c) => (c.aId === me ? c.bId : c.aId)))];
	const nombres = otros.length === 0
		? []
		: await orm().select({ id: users.id, username: users.username }).from(users).where(inArray(users.id, otros));
	const nameById = new Map(nombres.map((n) => [n.id, n.username] as const));
	const peerByConv = new Map(mias.map((c) => [c.id, c.aId === me ? c.bId : c.aId] as const));
	const tratos = juicios.map((j) => ({
		kind: j.kind,
		severity: j.severity,
		with: nameById.get(peerByConv.get(j.contextId) ?? '') ?? '?',
		text: ((j.content ?? {}) as Record<string, unknown>)['text'] ?? null,
		at: j.createdAt
	}));

	const reputacion = await orm()
		.select({ rubro: userReputation.rubro, bien: userReputation.bien, mal: userReputation.mal })
		.from(userReputation)
		.where(eq(userReputation.userId, me));

	const veredictos = veredictoRows.map((v) => ({
		...v,
		title: extractText((v.doc ?? []) as Doc).split('\n')[0]?.slice(0, 120) ?? ''
	}));
	return { enabled: true, veredictos, tratos, reputacion };
});
