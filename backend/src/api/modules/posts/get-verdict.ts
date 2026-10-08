// TYPE: Functional
// ROLE: Endpoint GET /postas/:id/juicio (veredicto público, voces solo autor).
// RESPONSIBILITY: Leer post_veredictos + último post_juicios; el detalle con
// autoría (quién dijo qué) solo lo ven el autor o un admin (regla POST-15).
// MAIN OPERATION: getJuicio answers the contract.
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { desc, eq, inArray } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { postJuicios, postVeredictos } from '../../../schema/moderation.ts';
import { users } from '../../../schema/auth.ts';
import { optionalUser } from '../../middleware/auth.ts';
import { postDetailById } from './feed-rows.ts';
import { hasRole } from './message-react.ts';
import { collectVoices } from './post-judge.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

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
	outcomes: { 200: 'OK', 403: 'Prohibido', 404: 'No encontrado' },
	examples: [
		{
			title: 'silencio (stub sin Laya)',
			answers: { tipo: 'silencio' },
			code: 200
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
		const admin = vid ? await hasRole(vid, 'admin') : false;
		if (!vid || (vid !== r.author_id && !admin)) throw new HTTPException(403, { message: 'Prohibido' });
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
