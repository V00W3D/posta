// TYPE: Functional
// ROLE: Endpoint POST /admin/moderacion/actuar (moderate an object, admin only).
// RESPONSIBILITY: Declaring its own contract and acting via the service.
// MAIN OPERATION: moderateAct is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { actuar, esAccionMod } from '../../../modules/admin/services/moderacion.ts';
import { esObjetoReporte } from '../../../modules/postas/services/reportes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const ActuarBody = v.object({
	objeto_tipo: v.string(),
	objeto_id: v.string(),
	accion: v.string(),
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
 * The contract removes all doubt: admin-only write; one action closes every
 * report on the object. Unknown object or action is 400 with field.
 */
export const ModerateActContract = {
	path: '/admin/moderacion/actuar',
	method: 'POST',
	summary: 'Apply a moderation action on an object (admin).',
	tags: ['admin'],
	guards: [exigirOrigen, requerirRol('admin')],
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
	if (!esObjetoReporte(body.objeto_tipo))
		throw new HTTPException(400, {
			message: 'Datos inválidos: objeto desconocido',
			cause: { field: 'objeto_tipo' }
		});
	const accion = normalizeAction(body.accion);
	if (!esAccionMod(accion))
		throw new HTTPException(400, {
			message: 'Datos inválidos: acción desconocida',
			cause: { field: 'accion' }
		});
	return actuar(ctx.user.userId, ipDe(c), body.objeto_tipo, body.objeto_id, accion, {
		motivo: body.motivo,
		dias: body.dias
	});
});
