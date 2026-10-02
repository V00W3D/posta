// TYPE: Functional
// ROLE: Legacy postas routes (only HTML compartir; the 21 JSON ones ride mountApi).
// RESPONSIBILITY: Keeping the mount point stable; mountApi() serves the endpoints.
// MAIN OPERATION: postasRoutes answers compartir legacy (mountApi does the rest).

import { Hono } from 'hono';
import { compartirHandler } from './controllers/compartir.ts';

export function postasRoutes(): Hono {
	const app = new Hono();
	// PENDIENTE: /compartir/postas/:id sirve HTML (og:* + meta refresh), no
	// entra al patrón JSON de defineEndpoint; queda legacy hasta que E. decida.
	app.get('/compartir/postas/:id', ...compartirHandler);
	return app;
}
