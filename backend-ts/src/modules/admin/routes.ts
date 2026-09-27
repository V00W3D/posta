// TYPE: Functional
// ROLE: Mapa de rutas de admin: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 3 rutas de admin (listar 200, rol 200, baja 204).
// MAIN OPERATION: adminRoutes monta listar/rol/baja exigiendo admin por middleware.

import { Hono } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import { listarHandler } from './controllers/listar.ts';
import { cambiarRolHandler } from './controllers/cambiar-rol.ts';
import { bajaHandler } from './controllers/baja.ts';
import { requerirAdmin } from '../auth/guard.ts';
import { CambiarRolInput } from './contracts/admin.ts';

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

export function adminRoutes(): Hono {
	const app = new Hono();
	app.get('/admin/users', requerirAdmin, listarHandler);
	app.patch(
		'/admin/users/:id/rol',
		requerirAdmin,
		vValidator('json', CambiarRolInput, gancho400),
		cambiarRolHandler
	);
	app.delete('/admin/users/:id', requerirAdmin, bajaHandler);
	return app;
}
