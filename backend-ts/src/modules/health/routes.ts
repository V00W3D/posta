// TYPE: Functional
// ROLE: Mapa de sondas de salud: método+path → handler, sin lógica propia.
// RESPONSIBILITY: Declarar GET / + HEAD / + GET /lista.
// MAIN OPERATION: healthRoutes monta las tres sondas finas.

import { Hono } from 'hono';
import { raizHandler } from './controllers/raiz.ts';
import { raizHeadHandler } from './controllers/raiz-head.ts';
import { listaHandler } from './controllers/lista.ts';

export function healthRoutes(): Hono {
	const app = new Hono();
	app.get('/', ...raizHandler);
	app.on('HEAD', ['/'], ...raizHeadHandler);
	app.get('/lista', ...listaHandler);
	return app;
}
