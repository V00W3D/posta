// TYPE: Functional
// ROLE: Mapa de rutas de ciudad/cuenta/feed/atributos: método+path → middlewares+handler.
// RESPONSIBILITY: Declarar GET /feed, GET /world/plots, PATCH /cuenta/terreno, foto y bio de perfil y atributos.
// MAIN OPERATION: worldRoutes monta feed+plots+mapa públicos, cuenta con sesión y perfil público.

import { Hono } from 'hono';
import {
	atributosPropiosHandler,
	atributosPublicosHandler,
	atributosReemplazoHandler,
	bioHandler,
	fotoHandler,
	mapaClavesHandler,
	mapaValoresHandler,
	miBioHandler,
	miFotoHandler,
	perfilPublicoHandler,
	plotsHandler,
	terrenoHandler
} from './controllers.ts';
import { feedHandler } from './feed.ts';
import { requerirSesion } from '../auth/guard.ts';

export function worldRoutes(): Hono {
	const app = new Hono();
	app.get('/feed', ...feedHandler);
	app.get('/world/plots', ...plotsHandler);
	app.patch('/cuenta/terreno', requerirSesion, ...terrenoHandler);
	app.patch('/cuenta/foto', requerirSesion, ...fotoHandler);
	app.get('/cuenta/foto', requerirSesion, ...miFotoHandler);
	app.patch('/cuenta/bio', requerirSesion, ...bioHandler);
	app.get('/cuenta/bio', requerirSesion, ...miBioHandler);
	app.get('/cuenta/atributos', requerirSesion, ...atributosPropiosHandler);
	app.put('/cuenta/atributos', requerirSesion, ...atributosReemplazoHandler);
	app.get('/usuarios/:username/atributos', ...atributosPublicosHandler);
	app.get('/usuarios/:username/perfil', ...perfilPublicoHandler);
	app.get('/mapa/claves', ...mapaClavesHandler);
	app.get('/mapa/valores', ...mapaValoresHandler);
	return app;
}
