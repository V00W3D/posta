// TYPE: Functional
// ROLE: Endpoint GET /zona/verificar (punto contra polígonos publicados).
// RESPONSIBILITY: Validar lat/lng con ZonaQuery (400 si falla) y verificar.
// MAIN OPERATION: zonaVerificarHandler verifica el punto (la ruta la pone routes.ts).

import { safeParse as safeParseZona } from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ZonaQuery } from '../contracts/zona.ts';
import { verificarZona } from '../services/zona.ts';
import { crearHandler } from '../../../utils/handlers.ts';

// Verifica un punto contra los polígonos publicados.
export const zonaVerificarHandler = crearHandler({
	handler: async (c) => {
		const q = c.req.query();
		const lat = Number(q['lat']);
		const lng = Number(q['lng']);
		const r = safeParseZona(ZonaQuery, { lat, lng });
		if (!r.success) {
			throw new HTTPException(400, {
				message:
					'Datos inválidos: ' +
					r.issues
						.map(
							(i) =>
								`${
									(i.path ?? [])
										.map((p) => String((p as { key?: unknown }).key ?? ''))
										.filter(Boolean)
										.join('.') || 'query'
								}: ${i.message}`
						)
						.join('; ')
			});
		}
		return c.json(await verificarZona(r.output.lat, r.output.lng), 200);
	},
});
