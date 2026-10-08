// TYPE: Functional
// ROLE: Endpoints PATCH /admin/reportes/:id y POST /admin/moderacion/actuar (solo admin).
// RESPONSIBILITY: Declarar ambos contratos y resolver vía servicios (una sola normalización de acción).
// MAIN OPERATION: updateReport y moderateAct son apps Hono listas; montar con app.route().

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, ipOf, requireRole } from '../../middleware/auth.ts';
import { applyModeration, isModAction } from './moderation.ts';
import { audit } from './audit.ts';
import { changeReportStatus, isReportObject, reportById } from '../posts/reports.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * Normalizes the legacy aliases: dar_de_baja / dar-baja / dar de baja → baja.
 * Only here so both spellings keep answering the same action.
 */
/** Símbolo exportado `normalizeAction`. */
const normalizeAction = (raw: unknown): string => {
	const clean = String(raw ?? '').trim();
	if (clean === 'dar_de_baja' || clean === 'dar-baja' || clean === 'dar de baja') return 'baja';
	return clean;
};

const ActuarBody = v.object({
	objeto_tipo: v.string(),
	objeto_id: v.string(),
	accion: v.string(),
	motivo: v.optional(v.string()),
	dias: v.optional(v.number())
});

/**
 * The contract removes all doubt: admin-only write; one action closes every
 * report on the object. Unknown object or action is 400 with field.
 */
export const ModerateActContract = {
	path: '/admin/moderacion/actuar',
	method: 'POST',
	summary: 'Apply a moderation action on an object (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [{ from: 'body', schema: ActuarBody }],
	O: v.unknown(),
	outcomes: {
		200: 'Acción aplicada',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado'
	},
	examples: [
		{
			title: 'oculta',
			sends: { objeto_tipo: 'posta', objeto_id: '0f3b2a1e-...', accion: 'ocultar', motivo: 'spam' },
			answers: { id: '0f3b2a1e-...' },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /admin/moderacion/actuar.
 * Mount it with `app.route('/', moderateAct)`.
 */
export const moderateAct = defineEndpoint(ModerateActContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { objeto_tipo: string; objeto_id: string; accion: string; motivo?: string; dias?: number };
	if (!isReportObject(body.objeto_tipo))
		throw new HTTPException(400, {
			message: 'Datos inválidos: objeto desconocido',
			cause: { field: 'objeto_tipo' }
		});
	const action = normalizeAction(body.accion);
	if (!isModAction(action))
		throw new HTTPException(400, {
			message: 'Datos inválidos: acción desconocida',
			cause: { field: 'accion' }
		});
	return applyModeration(ctx.user.userId, ipOf(c), body.objeto_tipo, body.objeto_id, action, {
		motivo: body.motivo,
		dias: body.dias
	});
});

const ReportIdParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

const ReportEstadoBody = v.object({
	estado: v.optional(v.string()),
	accion: v.optional(v.string()),
	motivo: v.optional(v.string()),
	dias: v.optional(v.number())
});

/**
 * The contract removes all doubt: admin-only write, uuid param (malformed →
 * 404 without oracle); with accion it moderates the reported object, without
 * it only changes the state from the allowlist.
 */
/** Símbolo exportado `UpdateReportContract`. */
export const UpdateReportContract = {
	path: '/admin/reportes/:id',
	method: 'PATCH',
	summary: 'Change a report state or moderate its object (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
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
 * Ready Hono app answering PATCH /admin/reports/:id.
 * Mount it with `app.route('/', updateReport)`.
 */
export const updateReport = defineEndpoint(UpdateReportContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const body = ctx.body as { estado?: string; accion?: string; motivo?: string; dias?: number };
	if (body.accion !== undefined) {
		const action = normalizeAction(body.accion);
		if (!isModAction(action))
			throw new HTTPException(400, {
				message: 'Datos inválidos: acción desconocida',
				cause: { field: 'accion' }
			});
		const rep = await reportById(id);
		return applyModeration(ctx.user.userId, ipOf(c), rep.objectType, rep.objectId, action, {
			motivo: body.motivo,
			dias: body.dias
		});
	}
	const row = await changeReportStatus(id, body.estado ?? '');
	await audit(ctx.user.userId, 'reporte_resuelto', { tipo: 'reporte', id }, { estado: body.estado }, ipOf(c));
	return row;
});
