// TYPE: Functional
// ROLE: Ofertas de mercado: el vendedor ve quién ofertó y cuánto.
// RESPONSIBILITY: GET /postas/:id/ofertas (solo autor, solo mercado) con
// username + monto de cada adhesion:ofrecer. Cierra el gap 132: el monto
// persistía pero era invisible para quien vende.
// DEFINES: ListOffersContract, listOffers.
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { orm } from '../../../db.ts';
import { postInteractions } from '../../../schema/social.ts';
import { users } from '../../../schema/auth.ts';
import { eventOrGone } from './asistencia.ts';
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

/** Lista de ofertas con monto (solo el autor la ve). */
/** Símbolo exportado `ListOffersContract`. */
export const ListOffersContract = {
	path: '/postas/:id/ofertas',
	method: 'GET',
	summary: 'List market offers with amounts (author only).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ ofertas: v.array(v.looseObject({})) }),
	outcomes: {
		200: 'Lista',
		403: 'Solo el autor',
	},
	examples: [{ title: 'lista', answers: { ofertas: [] } }]
} satisfies Contract;

/** Endpoint GET /postas/:id/ofertas (montar con app.route). */
/** Símbolo exportado `listOffers`. */
export const listOffers = defineEndpoint(ListOffersContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { post: targetPost } = await eventOrGone(String(ctx.params['id']));
	if (targetPost.canal !== 'mercado') throw new HTTPException(404, { message: 'No encontrado' });
	if (targetPost.author_id !== ctx.user.userId) throw new HTTPException(403, { message: 'Solo el autor ve las ofertas' });
	const rows = await orm().select({
		user_id: postInteractions.userId,
		username: users.username,
		monto: postInteractions.amount,
		creado_en: postInteractions.createdAt
	}).from(postInteractions)
		.innerJoin(users, eq(users.id, postInteractions.userId))
		.where(and(
			eq(postInteractions.postId, String(ctx.params['id'])),
			eq(postInteractions.type, 'adhesion:ofrecer')
		));
	return { status: 200, body: { ofertas: rows } };
});
