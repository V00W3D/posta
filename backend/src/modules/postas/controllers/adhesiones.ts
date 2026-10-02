// TYPE: Functional
// ROLE: Endpoints de adhesiones tipificadas (verbos por posta, sin likes genéricos).
// RESPONSIBILITY: Responder adherir/quitar con sesión, 404 sin oráculo y 400 por tipo inválido.
// MAIN OPERATION: adherirHandler responde 201/200 idempotente (la ruta la pone routes.ts).

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { usuarioDe } from '../../auth/guard.ts';
import { handler, UuidParam } from '../../../api/validation.ts';
import { adherir, esMontoAdhesion, esTipoAdhesion, esVerboDeCategoria, quitarAdhesion, TIPOS_ADHESION } from '../services/adhesiones.ts';
import { postaActivaPorId } from '../services/store.ts';

const AdherirParam = v.object({ id: v.pipe(v.string(), v.uuid()) });
const QuitarParam = v.object({
	id: v.pipe(v.string(), v.uuid()),
	tipo: v.pipe(v.string(), v.minLength(1))
});
const AdherirBody = v.object({ tipo: v.string(), monto: v.optional(v.unknown()) });

function hayMonto(monto: unknown): boolean {
	return monto !== undefined && monto !== null && String(monto).trim() !== '';
}

// POST /postas/:id/adherir: idempotente (201 nuevo, 200 ya adherida); 404 si la posta no está.
// El verbo debe valer para la categoría (400); el monto solo va con `ofrecer` (400).
export const adherirHandler = handler({
	params: AdherirParam,
	body: AdherirBody,
	handler: async (c, { params, body }) => {
		if (!esTipoAdhesion(body.tipo))
			throw new HTTPException(400, {
				message: `Datos inválidos: tipo vale ${TIPOS_ADHESION.join(', ')}`
			});
		const me = usuarioDe(c);
		const activa = await postaActivaPorId(params.id);
		if (!activa) throw new HTTPException(404, { message: 'No encontrado' });
		if (!esVerboDeCategoria(activa.categoria, body.tipo))
			throw new HTTPException(400, {
				message: `Datos inválidos: tipo no vale para la categoría ${activa.categoria}`
			});
		if (body.tipo !== 'ofrecer' && hayMonto(body.monto))
			throw new HTTPException(400, { message: 'Datos inválidos: monto solo vale con ofrecer' });
		if (!esMontoAdhesion(body.monto))
			throw new HTTPException(400, { message: 'Datos inválidos: monto decimal positivo de hasta 2 decimales' });
		const { bloqueadoEntre } = await import('../../social/vinculos.ts');
		if (activa.author_id !== me.userId && (await bloqueadoEntre(me.userId, activa.author_id))) throw new HTTPException(404, { message: 'No encontrado' });
		const nuevo = await adherir(me.userId, params.id, body.tipo, body.monto);
		if (nuevo && activa.author_id !== me.userId) {
			try {
				const { notificar } = await import('../../social/notificaciones.ts');
				await notificar({ destinatario: activa.author_id, tipo: 'adhesion', actor: me.userId, objetoTipo: 'posta', objetoId: params.id, agrupaClave: `adhesion:${params.id}` });
			} catch { /* la adhesión ya quedó */ }
		}
		return c.json({ adherida: true, tipo: body.tipo }, nuevo ? 201 : 200);
	}
});

// DELETE /postas/:id/adherir/:tipo: idempotente, siempre 204.
export const quitarAdhesionHandler = handler({
	params: QuitarParam,
	handler: async (c, { params }) => {
		await quitarAdhesion(usuarioDe(c).userId, params.id, params.tipo);
		return c.body(null, 204);
	}
});
