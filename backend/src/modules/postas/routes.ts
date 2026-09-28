// TYPE: Functional
// ROLE: Mapa de rutas de postas: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 20 rutas de postas.
// MAIN OPERATION: postasRoutes monta listar/ver/crear/editar/posicion/resolver/borrar/mensajes×2/encuentro/adherir×2/guardar×2/guardados/reportar/catálogos×4.

import { Hono } from 'hono';
import { listarHandler } from './controllers/listar.ts';
import { verHandler } from './controllers/ver.ts';
import { crear } from './controllers/crear.ts';
import { editarHandler } from './controllers/editar.ts';
import { posicionHandler } from './controllers/posicion.ts';
import { resolverHandler } from './controllers/resolver.ts';
import { borrarHandler } from './controllers/borrar.ts';
import { mensajesListarHandler } from './controllers/mensajes-listar.ts';
import { mensajesCrearHandler } from './controllers/mensajes-crear.ts';
import { encuentroHandler } from './controllers/encuentro.ts';
import { guardarHandler, guardadosListarHandler, quitarGuardadoHandler } from './controllers/guardados.ts';
import { reportarHandler } from './controllers/reportes.ts';
import { adherirHandler, quitarAdhesionHandler } from './controllers/adhesiones.ts';
import { categoriasHandler } from './controllers/categorias.ts';
import { plantillaHandler } from './controllers/plantilla.ts';
import { zonasHandler } from './controllers/zonas.ts';
import { zonaVerificarHandler } from './controllers/zona-verificar.ts';

import { requerirSesion } from '../auth/guard.ts';

export function postasRoutes(): Hono {
	const app = new Hono();
	app.get('/postas', ...listarHandler);
	app.get('/postas/:id', ...verHandler);
	app.post('/postas', requerirSesion, ...crear);
	app.patch('/postas/:id', requerirSesion, ...editarHandler);
	app.patch('/postas/:id/posicion', requerirSesion, ...posicionHandler);
	app.patch('/postas/:id/resolver', requerirSesion, ...resolverHandler);
	app.delete('/postas/:id', requerirSesion, ...borrarHandler);
	app.get('/postas/:id/mensajes', requerirSesion, ...mensajesListarHandler);
	app.post('/postas/:id/mensajes', requerirSesion, ...mensajesCrearHandler);
	app.post('/postas/:id/encuentro', requerirSesion, ...encuentroHandler);
	app.post('/postas/:id/adherir', requerirSesion, ...adherirHandler);
	app.delete('/postas/:id/adherir/:tipo', requerirSesion, ...quitarAdhesionHandler);
	app.post('/postas/:id/guardar', requerirSesion, ...guardarHandler);
	app.post('/postas/:id/reportar', requerirSesion, ...reportarHandler);
	app.delete('/postas/:id/guardar', requerirSesion, ...quitarGuardadoHandler);
	app.get('/cuenta/guardados', requerirSesion, ...guardadosListarHandler);
	app.get('/categorias', ...categoriasHandler);
	app.get('/plantillas/:categoria', ...plantillaHandler);
	app.get('/zonas', ...zonasHandler);
	app.get('/zona/verificar', ...zonaVerificarHandler);
	return app;
}
