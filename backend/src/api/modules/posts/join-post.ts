// TYPE: Functional
// ROLE: Endpoint POST /posts/:id/adherir (joins with a category verb).
// RESPONSIBILITY: Declaring its own contract and joining via the service.
// MAIN OPERATION: joinPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import {
	respond,
	isResponseAmount,
	isResponseType,
	isCategoryVerb,
	isPropertyVerb,
	RESPONSE_TYPES
} from './common.ts';
import { activePostById } from './common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write with follow quota, verb must
 * fit the category, amount only rides along with `ofrecer`, idempotent
 * (201 new, 200 already joined), blocked authors hide as 404.
 */
/** Símbolo exportado `JoinPostContract`. */
export const JoinPostContract = {
	path: '/postas/:id/adherir',
	method: 'POST',
	summary: 'Join a posta with a category verb.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ tipo: v.string(), monto: v.optional(v.unknown()) }) }
	],
	O: v.looseObject({ adherida: v.boolean(), tipo: v.string() }),
	outcomes: {
		200: 'Ya adherida',
		201: 'Adherida',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'join as helper',
			sends: { tipo: 'ayudar' },
			answers: { adherida: true, tipo: 'ayudar' },
			code: 201
		}
	]
} satisfies Contract;

/** An amount only counts when it carries visible digits. */
const hasAmount = (monto: unknown): boolean =>
	monto !== undefined && monto !== null && String(monto).trim() !== '';

/**
 * Ready Hono app answering POST /posts/:id/adherir.
 * Mount it with `app.route('/', joinPost)`.
 */
export const joinPost = defineEndpoint(JoinPostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const type = String(ctx.body['tipo']);
	const monto = ctx.body['monto'];
	if (!isResponseType(type))
		throw new HTTPException(400, { message: `Datos inválidos: tipo vale ${RESPONSE_TYPES.join(', ')}` });
	const me = ctx.user.userId;
	const activa = await activePostById(String(ctx.params['id']));
	if (!activa) throw new HTTPException(404, { message: 'No encontrado' });
	if (!isCategoryVerb(activa.categoria, type) && !isPropertyVerb((activa.propiedades ?? []) as string[], type))
		throw new HTTPException(400, { message: `Datos inválidos: tipo no vale para las propiedades ${(activa.propiedades ?? []).join(', ')}` });
	if (type !== 'ofrecer' && hasAmount(monto))
		throw new HTTPException(400, { message: 'Datos inválidos: monto solo vale con ofrecer' });
	if (!isResponseAmount(monto))
		throw new HTTPException(400, { message: 'Datos inválidos: monto decimal positivo de hasta 2 decimales' });
	const { blockedBetween } = await import('../social/common.ts');
	if (activa.author_id !== me && (await blockedBetween(me, activa.author_id)))
		throw new HTTPException(404, { message: 'No encontrado' });
	const id = String(ctx.params['id']);
	const nuevo = await respond(me, id, type, monto);
	if (nuevo && activa.author_id !== me) {
		try {
			const { notify } = await import('../social/common.ts');
			await notify({
				destinatario: activa.author_id,
				type: 'adhesion',
				actor: me,
				objectType: 'posta',
				objectId: id,
				agrupaKey: `adhesion:${id}`
			});
		} catch {
			// The join already landed; a missed bell never undoes it.
		}
	}
	return { status: nuevo ? 201 : 200, body: { adherida: true, tipo: type } };
});
