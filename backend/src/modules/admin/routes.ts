// TYPE: Functional
// ROLE: Mapa de rutas de admin: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 3 rutas de admin (listar 200, rol 200, baja 204).
// MAIN OPERATION: adminRoutes monta listar/rol/baja exigiendo admin por middleware.

import { Hono } from 'hono';
import { listarHandler } from './controllers/listar.ts';
import { cambiarRolHandler } from './controllers/cambiar-rol.ts';
import { bajaHandler } from './controllers/baja.ts';
import { requerirAdmin } from '../auth/guard.ts';

export function adminRoutes(): Hono {
	const app = new Hono();
	app.get('/admin/users', requerirAdmin, ...listarHandler);
	app.patch('/admin/users/:id/rol', requerirAdmin, ...cambiarRolHandler);
	app.delete('/admin/users/:id', requerirAdmin, ...bajaHandler);
	return app;
}
