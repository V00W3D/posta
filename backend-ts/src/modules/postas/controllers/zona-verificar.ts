// TYPE: Functional
// ROLE: Endpoint GET /zona/verificar (punto contra polígonos publicados).
// RESPONSIBILITY: Validar lat/lng con ZonaQuery (400 si falla) y verificar.
// MAIN OPERATION: zonaVerificarHandler verifica el punto (la ruta la pone routes.ts).

import type { Context } from 'hono';
import { safeParse as safeParseZona } from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ZonaQuery } from '../contracts/zona.ts';
import { verificarZona } from '../services/zona.ts';

// Verifica un punto contra los polígonos publicados.
export async function zonaVerificarHandler(c: Context): Promise<Response> {
	const q = c.req.query();
	const lat = Number(q['lat']);
	const lng = Number(q['lng']);
	const v = safeParseZona(ZonaQuery, { lat, lng });
	if (!v.success) {
		throw new HTTPException(400, {
			message:
				'Datos inválidos: ' +
				v.issues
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
	return c.json(await verificarZona(v.output.lat, v.output.lng), 200);
}
