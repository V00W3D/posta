// TYPE: Functional
// ROLE: Mapa de rutas de borradores: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 4 rutas (crear/turno/publicar/descartar) con Location e idempotencia de publicar.
// MAIN OPERATION: borradoresRoutes monta crear/turno/publicar/descartar exigiendo sesión por middleware.

import { Hono } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import { crearHandler } from './controllers/crear.ts';
import { turnoHandler } from './controllers/turno.ts';
import { publicarHandler } from './controllers/publicar.ts';
import { descartarHandler } from './controllers/descartar.ts';
import { requerirSesion } from '../auth/guard.ts';
import { BorradorTurnoInput } from './contracts/borradores.ts';

// 400 VALIDATION con el mismo detalle que el parseo manual (campo: motivo; body si no hay ruta).
const gancho400 = (r: {
	success: boolean;
	issues?: Array<{ message: string; path?: Array<{ key?: unknown }> }>;
}) => {
	if (!r.success) {
		const detalle = (r.issues ?? [])
			.map((i) => {
				const path =
					(i.path ?? [])
						.map((p) => String(p.key ?? ''))
						.filter(Boolean)
						.join('.') || 'body';
				return `${path}: ${i.message}`;
			})
			.join('; ');
		throw new HTTPException(400, { message: `Datos inválidos: ${detalle}` });
	}
};

export function borradoresRoutes(): Hono {
	const app = new Hono();
	app.post(
		'/borradores',
		requerirSesion,
		vValidator('json', BorradorTurnoInput, gancho400),
		crearHandler
	);
	app.post(
		'/borradores/:id/turno',
		requerirSesion,
		vValidator('json', BorradorTurnoInput, gancho400),
		turnoHandler
	);
	app.post('/borradores/:id/publicar', requerirSesion, publicarHandler);
	app.delete('/borradores/:id', requerirSesion, descartarHandler);
	return app;
}
