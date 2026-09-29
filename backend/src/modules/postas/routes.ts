// TYPE: Functional
// ROLE: Mapa de rutas de postas: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 21 rutas de postas.
// MAIN OPERATION: postasRoutes monta listar/ver/crear/editar/resolver/borrar/mensajes×4/encuentro/adherir×2/guardar×2/guardados/reportar×2/catálogos×4.

import { Hono } from 'hono';
import { listarHandler } from './controllers/listar.ts';
import { verHandler } from './controllers/ver.ts';
import { crear } from './controllers/crear.ts';
import { editarHandler } from './controllers/editar.ts';
import { resolverHandler } from './controllers/resolver.ts';
import { borrarHandler } from './controllers/borrar.ts';
import { mensajesListarHandler } from './controllers/mensajes-listar.ts';
import { mensajesCrearHandler } from './controllers/mensajes-crear.ts';
import { mensajesBorrarHandler, mensajesEditarHandler } from './controllers/mensajes-editar.ts';
import { encuentroHandler } from './controllers/encuentro.ts';
import { guardarHandler, guardadosListarHandler, quitarGuardadoHandler } from './controllers/guardados.ts';
import { reportarHandler } from './controllers/reportes.ts';
import { crearReporteHandler } from './controllers/reportes-nuevo.ts';
import { adherirHandler, quitarAdhesionHandler } from './controllers/adhesiones.ts';
import { categoriasHandler } from './controllers/categorias.ts';
import { plantillaHandler } from './controllers/plantilla.ts';
import { zonasHandler } from './controllers/zonas.ts';
import { zonaVerificarHandler } from './controllers/zona-verificar.ts';
import { compartirHandler } from './controllers/compartir.ts';

import { exigirOrigen, requerirSesion } from '../auth/guard.ts';
import { limitar } from '../auth/services/limites.ts';
import { requerirAutorOPermisoGrupo } from './services/autoria.ts';

// La posta es pública: inexistente es 404 y ajena es 403 (un solo guard).
// GRUP-03: la posta de grupo la toca su autor o quien puede publicar por el grupo.
const soloAutor = requerirAutorOPermisoGrupo();

export function postasRoutes(): Hono {
	const app = new Hono();
	app.get('/postas', ...listarHandler);
	app.get('/postas/:id', ...verHandler);
	app.post('/postas', exigirOrigen, requerirSesion, limitar('posta_crear'), ...crear);
	app.patch('/postas/:id', exigirOrigen, requerirSesion, soloAutor, ...editarHandler);
	app.patch(
		'/postas/:id/resolver',
		exigirOrigen,
		requerirSesion,
		soloAutor,
		...resolverHandler
	);
	app.delete('/postas/:id', exigirOrigen, requerirSesion, soloAutor, ...borrarHandler);
	app.get('/postas/:id/mensajes', requerirSesion, ...mensajesListarHandler);
	app.post('/postas/:id/mensajes', exigirOrigen, requerirSesion, limitar('mensaje'), ...mensajesCrearHandler);
	app.patch('/postas/:id/mensajes/:mensajeId', exigirOrigen, requerirSesion, ...mensajesEditarHandler);
	app.delete('/postas/:id/mensajes/:mensajeId', exigirOrigen, requerirSesion, ...mensajesBorrarHandler);
	app.post('/postas/:id/encuentro', exigirOrigen, requerirSesion, ...encuentroHandler);
	app.post('/postas/:id/adherir', exigirOrigen, requerirSesion, limitar('seguir'), ...adherirHandler);
	app.delete(
		'/postas/:id/adherir/:tipo',
		exigirOrigen,
		requerirSesion,
		...quitarAdhesionHandler
	);
	app.post('/postas/:id/guardar', exigirOrigen, requerirSesion, ...guardarHandler);
	app.post('/postas/:id/reportar', exigirOrigen, requerirSesion, limitar('reportar'), ...reportarHandler);
	app.post('/reportes', exigirOrigen, requerirSesion, limitar('reportar'), ...crearReporteHandler);
	app.delete('/postas/:id/guardar', exigirOrigen, requerirSesion, ...quitarGuardadoHandler);
	app.get('/cuenta/guardados', requerirSesion, ...guardadosListarHandler);
	app.get('/categorias', ...categoriasHandler);
	app.get('/plantillas/:categoria', ...plantillaHandler);
	app.get('/zonas', ...zonasHandler);
	app.get('/zona/verificar', ...zonaVerificarHandler);
	app.get('/compartir/postas/:id', ...compartirHandler);
	return app;
}
