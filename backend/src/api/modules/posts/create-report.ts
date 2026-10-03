// TYPE: Functional
// ROLE: Endpoint POST /reports (single report desk for any object).
// RESPONSIBILITY: Declaring its own contract and reporting via the service.
// MAIN OPERATION: createReport is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import {
	isReportObject,
	reportObject,
	validateDetail,
	validateNewReason,
	type ReportObject
} from './common.ts';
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
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('reportar')],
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
 * Ready Hono app answering POST /reports.
 * Mount it with `app.route('/', createReport)`.
 */
export const createReport = defineEndpoint(CreateReportContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const tipo = String(ctx.body['objeto_tipo']);
	const id = String(ctx.body['objeto_id']);
	if (!isReportObject(tipo))
		throw new HTTPException(400, { message: 'Datos inválidos: objeto_tipo vale posta, perfil, grupo, mensaje' });
	if (!UUID.test(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const motivo = validateNewReason(String(ctx.body['motivo']));
	const detalle = validateDetail(ctx.body['detalle'] as string | undefined);
	const nuevo = await reportObject(ctx.user.userId, tipo as ReportObject, id, motivo, detalle);
	return { status: nuevo ? 201 : 200, body: { reportado: true } };
});
