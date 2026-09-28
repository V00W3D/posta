// TYPE: Functional
// ROLE: Mapa de rutas de admin: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 5 rutas de admin (listar 200, rol 200, baja 204, reportes×2).
// MAIN OPERATION: adminRoutes monta listar/rol/baja/reportes exigiendo admin por middleware.

import { Hono } from 'hono';
import { listarHandler } from './controllers/listar.ts';
import { reporteEstadoHandler, reportesListarHandler } from './controllers/reportes.ts';
import { cambiarRolHandler } from './controllers/cambiar-rol.ts';
import { bajaHandler } from './controllers/baja.ts';
import { requerirAdmin } from '../auth/guard.ts';

export function adminRoutes(): Hono {
	const app = new Hono();
	app.get('/admin/users', requerirAdmin, ...listarHandler);
	app.patch('/admin/users/:id/rol', requerirAdmin, ...cambiarRolHandler);
	app.delete('/admin/users/:id', requerirAdmin, ...bajaHandler);
	app.get('/admin/reportes', requerirAdmin, ...reportesListarHandler);
	app.patch('/admin/reportes/:id', requerirAdmin, ...reporteEstadoHandler);
	return app;
}
