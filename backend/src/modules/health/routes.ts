// TYPE: Functional
// ROLE: Legacy health routes (empty: all migrated to api/*).
// RESPONSIBILITY: Keeping the mount point stable; mountApi() serves the endpoints.
// MAIN OPERATION: healthRoutes answers an empty app (mountApi does the work).

import { Hono } from 'hono';

/** Empty by design: migrated endpoints mount through mountApi(), not here. */
export const healthRoutes = (): Hono => {
	const app = new Hono();
	return app;
};
