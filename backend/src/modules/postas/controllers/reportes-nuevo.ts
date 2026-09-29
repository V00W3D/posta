// TYPE: Functional
// ROLE: Endpoint único de reportes (con sesión, 404 sin oráculo).
// RESPONSIBILITY: Responder POST /reportes idempotente con motivo de lista y detalle opcional.
// MAIN OPERATION: crearReporteHandler valida objeto/motivo/detalle y responde 201/200 idempotente.

import { HTTPException } from 'hono/http-exception';
import { usuarioDe } from '../../auth/guard.ts';
import { handler } from '../../../utils/handlers.ts';
import { esObjetoReporte, reportar, validarDetalle, validarMotivoNuevo, type ObjetoReporte } from '../services/reportes.ts';
import * as v from 'valibot';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /reportes: idempotente (201 nuevo, 200 ya reportado); 400 motivo/detalle
// o autorreporte; 404 si el objeto no está. El viejo POST /postas/:id/reportar
// sigue igual hasta migrar el cliente.
export const crearReporteHandler = handler({
	body: v.object({
		objeto_tipo: v.string(),
		objeto_id: v.string(),
		motivo: v.string(),
		detalle: v.optional(v.string())
	}),
	handler: async (c, { body }) => {
		if (!esObjetoReporte(body.objeto_tipo))
			throw new HTTPException(400, { message: 'Datos inválidos: objeto_tipo vale posta, perfil, grupo, mensaje' });
		if (!UUID.test(body.objeto_id)) throw new HTTPException(404, { message: 'No encontrado' });
		const motivo = validarMotivoNuevo(body.motivo);
		const detalle = validarDetalle(body.detalle);
		const me = usuarioDe(c);
		const nuevo = await reportar(me.userId, body.objeto_tipo as ObjetoReporte, body.objeto_id, motivo, detalle);
		return c.json({ reportado: true }, nuevo ? 201 : 200);
	}
});
