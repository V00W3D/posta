// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/adherir (joins with a category verb).
// RESPONSIBILITY: Declaring its own contract and joining via the service.
// MAIN OPERATION: joinPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import {
	adherir,
	esMontoAdhesion,
	esTipoAdhesion,
	esVerboDeCategoria,
	TIPOS_ADHESION
} from '../../../modules/postas/services/adhesiones.ts';
import { postaActivaPorId } from '../../../modules/postas/services/store.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write with follow quota, verb must
 * fit the category, amount only rides along with `ofrecer`, idempotent
 * (201 new, 200 already joined), blocked authors hide as 404.
 */
export const JoinPostContract = {
	path: '/postas/:id/adherir',
	method: 'POST',
	summary: 'Join a posta with a category verb.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, limitar('seguir')],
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
 * Ready Hono app answering POST /postas/:id/adherir.
 * Mount it with `app.route('/', joinPost)`.
 */
export const joinPost = defineEndpoint(JoinPostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const tipo = String(ctx.body['tipo']);
	const monto = ctx.body['monto'];
	if (!esTipoAdhesion(tipo))
		throw new HTTPException(400, { message: `Datos inválidos: tipo vale ${TIPOS_ADHESION.join(', ')}` });
	const me = ctx.user.userId;
	const activa = await postaActivaPorId(String(ctx.params['id']));
	if (!activa) throw new HTTPException(404, { message: 'No encontrado' });
	if (!esVerboDeCategoria(activa.categoria, tipo))
		throw new HTTPException(400, { message: `Datos inválidos: tipo no vale para la categoría ${activa.categoria}` });
	if (tipo !== 'ofrecer' && hasAmount(monto))
		throw new HTTPException(400, { message: 'Datos inválidos: monto solo vale con ofrecer' });
	if (!esMontoAdhesion(monto))
		throw new HTTPException(400, { message: 'Datos inválidos: monto decimal positivo de hasta 2 decimales' });
	const { bloqueadoEntre } = await import('../../../modules/social/vinculos.ts');
	if (activa.author_id !== me && (await bloqueadoEntre(me, activa.author_id)))
		throw new HTTPException(404, { message: 'No encontrado' });
	const id = String(ctx.params['id']);
	const nuevo = await adherir(me, id, tipo, monto);
	if (nuevo && activa.author_id !== me) {
		try {
			const { notificar } = await import('../../../modules/social/notificaciones.ts');
			await notificar({
				destinatario: activa.author_id,
				tipo: 'adhesion',
				actor: me,
				objetoTipo: 'posta',
				objetoId: id,
				agrupaClave: `adhesion:${id}`
			});
		} catch {
			// The join already landed; a missed bell never undoes it.
		}
	}
	return { status: nuevo ? 201 : 200, body: { adherida: true, tipo } };
});
