// TYPE: Functional
// ROLE: Legacy eventos routes (WS now; SSE retired).
// RESPONSIBILITY: Keeping the mount point stable; the WS channel mounts here.
// MAIN OPERATION: eventosRoutes mounts canalEventos (contract in-file).

import { Hono } from 'hono';

/** Empty by design: the WS channel mounts through mountApi(), not here. */
export const eventosRoutes = (): Hono => {
	const app = new Hono();
	return app;
};
