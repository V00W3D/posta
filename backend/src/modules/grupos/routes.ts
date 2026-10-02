// TYPE: Functional
// ROLE: Legacy grupos routes (empty: all 16 migrated to api/*).
// RESPONSIBILITY: Keeping the mount point stable; mountApi() serves the endpoints.
// MAIN OPERATION: gruposRoutes answers an empty app (mountApi does the work).

import { Hono } from 'hono';

/** Empty by design: migrated endpoints mount through mountApi(), not here. */
export const gruposRoutes = (): Hono => {
	const app = new Hono();
	return app;
};
