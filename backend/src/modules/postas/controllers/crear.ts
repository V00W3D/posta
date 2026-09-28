// TYPE: Functional
// ROLE: Endpoint POST /postas (publica con autor = token e idempotencia).
// RESPONSIBILITY: Publicar con Idempotency-Key uuid v4 opcional que reusa el 201.
// MAIN OPERATION: handler publica la posta (la ruta la pone routes.ts).

import { usuarioDe } from '../../auth/guard.ts';
import { CrearPostaInput } from 'posta-shared';
import { claveIdempotente, idemBuscar, idemGuardar } from '../services/idempotencia.ts';
import { publicarPosta } from '../services/crear.ts';
import { handler } from '../../../utils/handlers.ts';

// precio/lugar/flex_price/disponible no están en el esquema shared (límite: solo backend): se leen del crudo.
function extraPrecioLugar(raw: unknown): Record<string, unknown> {
	const o = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	const out: Record<string, unknown> = {};
	if (o['precio'] !== undefined) out['precio'] = o['precio'];
	if (o['lugar'] !== undefined) out['lugar'] = o['lugar'];
	if (o['flex_price'] !== undefined) out['flex_price'] = o['flex_price'];
	if (o['disponible'] !== undefined) out['disponible'] = o['disponible'];
	return out;
}

// Publica una posta (autor = token). Idempotency-Key uuid v4 opcional reusa el 201.
// precio/lugar/flex_price/disponible llegan en el crudo (el esquema shared los recorta): se fusionan acá.
export const crear = handler({
	body: CrearPostaInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const key = claveIdempotente(c.req.header('Idempotency-Key'));
		if (key) {
			const previa = idemBuscar(me.userId, key);
			if (previa) {
				c.header('Location', previa.location);
				c.header('Content-Type', 'application/json');
				return c.body(previa.cuerpo, 201);
			}
		}
		const { out, cuerpo, location } = await publicarPosta(me.userId, {
			...(body as Record<string, unknown>),
			...extraPrecioLugar(await c.req.json().catch(() => ({})))
		} as unknown as Parameters<typeof publicarPosta>[1]);
		if (key) idemGuardar(me.userId, key, cuerpo, location);
		c.header('Location', location);
		return c.json(out, 201);
	},
});
