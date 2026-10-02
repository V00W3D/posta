// TYPE: Functional
// ROLE: Endpoint PATCH /admin/reportes/:id (change state or moderate, admin only).
// RESPONSIBILITY: Declaring its own contract and resolving via the services.
// MAIN OPERATION: updateReport is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { cambiarEstadoReporte, obtenerReportePorId } from '../../../modules/postas/services/reportes.ts';
import { actuar, esAccionMod } from '../../../modules/admin/services/moderacion.ts';
import { auditar } from '../../../modules/admin/services/auditoria.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const ReportIdParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

const ReportEstadoBody = v.object({
	estado: v.optional(v.string()),
	accion: v.optional(v.string()),
	motivo: v.optional(v.string()),
	dias: v.optional(v.number())
});

/**
 * Normalizes the legacy aliases: dar_de_baja / dar-baja / dar de baja → baja.
 * Only here so both spellings keep answering the same action.
 */
const normalizeAction = (raw: unknown): string => {
	const clean = String(raw ?? '').trim();
	if (clean === 'dar_de_baja' || clean === 'dar-baja' || clean === 'dar de baja') return 'baja';
	return clean;
};

/**
 * The contract removes all doubt: admin-only write, uuid param (malformed →
 * 404 without oracle); with accion it moderates the reported object, without
 * it only changes the state from the allowlist.
 */
export const UpdateReportContract = {
	path: '/admin/reportes/:id',
	method: 'PATCH',
	summary: 'Change a report state or moderate its object (admin).',
	tags: ['admin'],
	guards: [exigirOrigen, requerirRol('admin')],
	I: [
		{ from: 'params', schema: ReportIdParams },
		{ from: 'body', schema: ReportEstadoBody }
	],
	O: v.unknown(),
	outcomes: {
		200: 'Resuelto',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado'
	},
	examples: [{ title: 'revisa', sends: { estado: 'revisado' }, answers: { id: '0f3b2a1e-...' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /admin/reportes/:id.
 * Mount it with `app.route('/', updateReport)`.
 */
export const updateReport = defineEndpoint(UpdateReportContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const body = ctx.body as { estado?: string; accion?: string; motivo?: string; dias?: number };
	if (body.accion !== undefined) {
		const accion = normalizeAction(body.accion);
		if (!esAccionMod(accion))
			throw new HTTPException(400, {
				message: 'Datos inválidos: acción desconocida',
				cause: { field: 'accion' }
			});
		const rep = await obtenerReportePorId(id);
		return actuar(ctx.user.userId, ipDe(c), rep.objetoTipo, rep.objetoId, accion, {
			motivo: body.motivo,
			dias: body.dias
		});
	}
	const fila = await cambiarEstadoReporte(id, body.estado ?? '');
	await auditar(ctx.user.userId, 'reporte_resuelto', { tipo: 'reporte', id }, { estado: body.estado }, ipDe(c));
	return fila;
});
