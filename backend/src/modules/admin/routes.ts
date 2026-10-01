// TYPE: Functional
// ROLE: Mapa de rutas de admin: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 12 rutas de admin (listar 200, rol 200, baja 204, restaurar 200, reportes×2, moderación×3, categorías×2, auditoría 200).
// MAIN OPERATION: adminRoutes monta listar/rol/baja/restaurar/reportes/categorías/auditoría exigiendo admin por el guard único de rol.

import { Hono } from 'hono';
import { listarHandler } from './controllers/listar.ts';
import { reporteEstadoHandler, reportesListarHandler } from './controllers/reportes.ts';
import { cambiarRolHandler } from './controllers/cambiar-rol.ts';
import { bajaHandler } from './controllers/baja.ts';
import { restaurarHandler } from './controllers/restaurar.ts';
import { crearCategoriaHandler } from './controllers/categorias-crear.ts';
import { desactivarCategoriaHandler } from './controllers/categorias-desactivar.ts';
import { actuarHandler, colaHandler, levantarHandler } from './controllers/moderacion.ts';
import { auditoriaHandler } from './controllers/auditoria.ts';
import { exigirOrigen, requerirRol } from '../auth/guard.ts';

// Todas las /admin/* pasan por el mismo guard de rol (FUND-04).
const soloAdmin = requerirRol('admin');

export function adminRoutes(): Hono {
	const app = new Hono();
	app.get('/admin/users', soloAdmin, ...listarHandler);
	app.patch('/admin/users/:id/rol', exigirOrigen, soloAdmin, ...cambiarRolHandler);
	app.delete('/admin/users/:id', exigirOrigen, soloAdmin, ...bajaHandler);
	app.patch('/admin/users/:id/restaurar', exigirOrigen, soloAdmin, ...restaurarHandler);
	app.post('/admin/users/:id/restaurar', exigirOrigen, soloAdmin, ...restaurarHandler);
	app.get('/admin/reportes', soloAdmin, ...reportesListarHandler);
	app.patch('/admin/reportes/:id', exigirOrigen, soloAdmin, ...reporteEstadoHandler);
	app.get('/admin/moderacion', soloAdmin, ...colaHandler);
	app.post('/admin/moderacion/actuar', exigirOrigen, soloAdmin, ...actuarHandler);
	app.post('/admin/moderacion/levantar', exigirOrigen, soloAdmin, ...levantarHandler);
	app.post('/admin/categorias', exigirOrigen, soloAdmin, ...crearCategoriaHandler);
	app.patch('/admin/categorias/:slug/desactivar', exigirOrigen, soloAdmin, ...desactivarCategoriaHandler);
	app.get('/admin/auditoria', soloAdmin, ...auditoriaHandler);
	return app;
}
