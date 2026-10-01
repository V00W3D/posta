// TYPE: Functional
// ROLE: Mapa de rutas de ciudad/cuenta/feed/atributos: método+path → middlewares+handler.
// RESPONSIBILITY: Declarar GET /feed, GET /world/plots, foto y bio de perfil y atributos.
// MAIN OPERATION: worldRoutes monta feed+plots+mapa públicos, cuenta con sesión y perfil público.

import { Hono } from 'hono';
import {
	atributoDeleteHandler,
	atributoPutHandler,
	atributoVisibilidadHandler,
	atributosPropiosHandler,
	atributosPublicosHandler,
	atributosReemplazoHandler,
	bioHandler,
	fotoHandler,
	mapaClavesHandler,
	mapaValoresHandler,
	miBioHandler,
	miFotoHandler,
	misNombresHandler,
	nombresHandler,
	perfilPublicoHandler,
	plotsHandler,
	plotsResumenHandler,
	sugerenciasHandler,
	tiendaHandler,
	vecinasHandler
} from './controllers.ts';
import { feedHandler } from './feed.ts';
import { mapaBuscarHandler } from './buscar-mapa.ts';
import { exigirOrigen, requerirSesion } from '../auth/guard.ts';
import { limitar } from '../auth/services/limites.ts';

export function worldRoutes(): Hono {
	const app = new Hono();
	app.get('/feed', ...feedHandler);
	app.get('/world/plots/resumen', ...plotsResumenHandler);
	app.get('/world/plots/vecinas', ...vecinasHandler);
	app.get('/world/plots', ...plotsHandler);
	app.get('/mapa/sugerencias', ...sugerenciasHandler);
	app.patch('/cuenta/foto', exigirOrigen, requerirSesion, ...fotoHandler);
	app.patch('/me/foto', exigirOrigen, requerirSesion, ...fotoHandler); // PERF-03: ruta canónica de la card (alias de compat: /cuenta/foto).
	app.get('/cuenta/foto', requerirSesion, ...miFotoHandler);
	app.get('/me/foto', requerirSesion, ...miFotoHandler); // PERF-03: lectura canónica (alias: /cuenta/foto).
	app.patch('/cuenta/bio', exigirOrigen, requerirSesion, ...bioHandler);
	app.get('/cuenta/bio', requerirSesion, ...miBioHandler);
	app.get('/cuenta/nombres', requerirSesion, ...misNombresHandler);
	app.patch('/cuenta/nombres', exigirOrigen, requerirSesion, ...nombresHandler);
	app.get('/cuenta/atributos', requerirSesion, ...atributosPropiosHandler);
	app.put('/cuenta/atributos', exigirOrigen, requerirSesion, ...atributosReemplazoHandler);
	app.put('/me/atributos/:clave', exigirOrigen, requerirSesion, ...atributoPutHandler); // PERF-04: ruta canónica de la card (alias de compat: /cuenta/atributos/:clave).
	app.put('/cuenta/atributos/:clave', exigirOrigen, requerirSesion, ...atributoPutHandler);
	app.delete('/me/atributos/:clave', exigirOrigen, requerirSesion, ...atributoDeleteHandler); // PERF-04: baja idempotente (alias: /cuenta/atributos/:clave).
	app.delete('/cuenta/atributos/:clave', exigirOrigen, requerirSesion, ...atributoDeleteHandler);
	app.patch('/me/atributos/:clave/visibilidad', exigirOrigen, requerirSesion, ...atributoVisibilidadHandler); // PERF-05: ruta canónica de la card (alias de compat: /cuenta/atributos/:clave/visibilidad).
	app.patch('/cuenta/atributos/:clave/visibilidad', exigirOrigen, requerirSesion, ...atributoVisibilidadHandler);
	app.get('/usuarios/:username/atributos', ...atributosPublicosHandler);
	app.get('/usuarios/:username/perfil', ...perfilPublicoHandler);
	app.get('/users/:username', ...perfilPublicoHandler); // PERF-01: ruta canónica de la card (alias de compat: /usuarios/:username/perfil).
	app.get('/mapa/claves', ...mapaClavesHandler);
	app.get('/mapa/buscar', limitar('mapa_buscar'), ...mapaBuscarHandler);
	app.get('/mapa/valores', limitar('mapa_buscar'), ...mapaValoresHandler);
	app.put('/me/tienda', exigirOrigen, requerirSesion, ...tiendaHandler); // PERF-06: ruta canónica de la card.
	return app;
}
