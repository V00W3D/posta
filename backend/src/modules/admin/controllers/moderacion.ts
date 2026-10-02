// TYPE: Functional
// ROLE: Endpoints admin de la cola de moderación (solo admin).
// RESPONSIBILITY: Exponer la cola agrupada por objeto y aplicar una acción que cierra reportes y audita.
// MAIN OPERATION: colaHandler devuelve grupos pendientes; actuarHandler y levantarHandler mutan con motivo y días validados.

import * as v from 'valibot';
import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { handler } from '../../../api/validation.ts';
import { actuar, cola, esAccionMod, levantarSuspension } from '../services/moderacion.ts';
import { esObjetoReporte } from '../../postas/services/reportes.ts';

// GET /admin/moderacion: pendientes agrupados por objeto con historial.
export const colaHandler = handler({
	handler: async (c) => {
		return c.json(await cola(), 200);
	}
});

const ActuarInput = v.object({
	objeto_tipo: v.string(),
	objeto_id: v.string(),
	accion: v.string(),
	motivo: v.optional(v.string()),
	dias: v.optional(v.number())
});

// POST /admin/moderacion/actuar: una acción cierra los reportes del objeto.
export const actuarHandler = handler({
	body: ActuarInput,
	handler: async (c, { body }) => {
		const admin = usuarioDe(c);
		let accionRaw = String(body.accion ?? '').trim();
		if (accionRaw === 'dar_de_baja' || accionRaw === 'dar-baja' || accionRaw === 'dar de baja') accionRaw = 'baja';
		if (!esObjetoReporte(body.objeto_tipo))
			return c.json({ error: { code: 'VALIDATION', message: 'Datos inválidos: objeto desconocido', field: 'objeto_tipo' } }, 400);
		if (!esAccionMod(accionRaw))
			return c.json({ error: { code: 'VALIDATION', message: 'Datos inválidos: acción desconocida', field: 'accion' } }, 400);
		const fila = await actuar(admin.userId, ipDe(c), body.objeto_tipo, body.objeto_id, accionRaw, {
			motivo: body.motivo,
			dias: body.dias
		});
		return c.json(fila, 200);
	}
});

const LevantarInput = v.object({ user_id: v.string() });

// POST /admin/moderacion/levantar: levanta una suspensión antes del plazo.
export const levantarHandler = handler({
	body: LevantarInput,
	handler: async (c, { body }) => {
		const admin = usuarioDe(c);
		return c.json(await levantarSuspension(admin.userId, ipDe(c), body.user_id), 200);
	}
});
