// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/reportar (reports a posta, legacy shape).
// RESPONSIBILITY: Declaring its own contract and reporting via the service.
// MAIN OPERATION: reportPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { reportarPosta, validarMotivo } from '../../../modules/postas/services/reportes.ts';
import { postaActivaPorId } from '../../../modules/postas/services/store.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write with report quota, motive of
 * 1–200 chars, idempotent (201 new, 200 already reported), missing is 404.
 */
export const ReportPostContract = {
	path: '/postas/:id/reportar',
	method: 'POST',
	summary: 'Report a posta with a short motive.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, limitar('reportar')],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ motivo: v.optional(v.unknown()) }) }
	],
	O: v.looseObject({ reportada: v.boolean() }),
	outcomes: {
		200: 'Ya reportada',
		201: 'Reportada',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'spam report',
			sends: { motivo: 'Es spam' },
			answers: { reportada: true },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /postas/:id/reportar.
 * Mount it with `app.route('/', reportPost)`.
 */
export const reportPost = defineEndpoint(ReportPostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// The service owns the 1–200 motive rule; an absent body fails there as 400.
	const motivo = validarMotivo(ctx.body['motivo']);
	if (!(await postaActivaPorId(String(ctx.params['id'])))) throw new HTTPException(404, { message: 'No encontrado' });
	const nuevo = await reportarPosta(ctx.user.userId, String(ctx.params['id']), motivo);
	return { status: nuevo ? 201 : 200, body: { reportada: true } };
});
