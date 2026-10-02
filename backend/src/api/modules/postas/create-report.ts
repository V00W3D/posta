// TYPE: Functional
// ROLE: Endpoint POST /reportes (single report desk for any object).
// RESPONSIBILITY: Declaring its own contract and reporting via the service.
// MAIN OPERATION: createReport is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import {
	esObjetoReporte,
	reportar,
	validarDetalle,
	validarMotivoNuevo,
	type ObjetoReporte
} from '../../../modules/postas/services/reportes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** UUID shape: malformed ids are 404 without oracle, same as missing. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The contract removes all doubt: session write with report quota, object
 * from the allowed list, idempotent (201 new, 200 already reported).
 */
export const CreateReportContract = {
	path: '/reportes',
	method: 'POST',
	summary: 'Report any object (posta, profile, group, message).',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, limitar('reportar')],
	I: [
		{
			from: 'body',
			schema: v.object({
				objeto_tipo: v.string(),
				objeto_id: v.string(),
				motivo: v.string(),
				detalle: v.optional(v.string())
			})
		}
	],
	O: v.looseObject({ reportado: v.boolean() }),
	outcomes: {
		200: 'Ya reportado',
		201: 'Reportado',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		404: 'No encontrado',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'report a posta',
			sends: { objeto_tipo: 'posta', objeto_id: '0f3b2a1e-...', motivo: 'spam' },
			answers: { reportado: true },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /reportes.
 * Mount it with `app.route('/', createReport)`.
 */
export const createReport = defineEndpoint(CreateReportContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const tipo = String(ctx.body['objeto_tipo']);
	const id = String(ctx.body['objeto_id']);
	if (!esObjetoReporte(tipo))
		throw new HTTPException(400, { message: 'Datos inválidos: objeto_tipo vale posta, perfil, grupo, mensaje' });
	if (!UUID.test(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const motivo = validarMotivoNuevo(String(ctx.body['motivo']));
	const detalle = validarDetalle(ctx.body['detalle'] as string | undefined);
	const nuevo = await reportar(ctx.user.userId, tipo as ObjetoReporte, id, motivo, detalle);
	return { status: nuevo ? 201 : 200, body: { reportado: true } };
});
