// TYPE: Functional
// ROLE: Endpoint GET /zona/verificar (punto contra polígonos publicados).
// RESPONSIBILITY: Validar lat/lng con ZonaQuery (400 si falla) y verificar.
// MAIN OPERATION: zonaVerificarHandler verifica el punto (la ruta la pone routes.ts).

import * as v from 'valibot';
import { safeParse as safeParseZona } from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ZonaQuery } from '../contracts/zona.ts';
import { verificarZona } from '../services/zona.ts';
import { handler } from '../../../utils/handlers.ts';

// La query viaja como strings: presencia validada acá, rango con ZonaQuery (400 con campo).
const ZonaQueryStr = v.object({ lat: v.string(), lng: v.string() });

// Verifica un punto contra los polígonos publicados.
export const zonaVerificarHandler = handler({
	query: ZonaQueryStr,
	handler: async (c, { query }) => {
		const r = safeParseZona(ZonaQuery, { lat: Number(query.lat), lng: Number(query.lng) });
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
