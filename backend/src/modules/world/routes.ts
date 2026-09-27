// TYPE: Functional
// ROLE: Mapa de rutas de ciudad/cuenta/feed: método+path → middlewares+handler.
// RESPONSIBILITY: Declarar GET /feed, GET /world/plots y PATCH /cuenta/terreno.
// MAIN OPERATION: worldRoutes monta feed+plots públicos y renombre con sesión.

import { Hono } from 'hono';
import { plotsHandler, terrenoHandler } from './controllers.ts';
import { feedHandler } from './feed.ts';
import { requerirSesion } from '../auth/guard.ts';

export function worldRoutes(): Hono {
	const app = new Hono();
	app.get('/feed', ...feedHandler);
	app.get('/world/plots', ...plotsHandler);
	app.patch('/cuenta/terreno', requerirSesion, ...terrenoHandler);
	return app;
}
