// TYPE: Functional
// ROLE: Legacy auth routes (empty: all 33 migrated to api/*).
// RESPONSIBILITY: Keeping the mount point stable; mountApi() serves the endpoints.
// MAIN OPERATION: authRoutes answers an empty app (mountApi does the work).

import { Hono } from 'hono';

/** Empty by design: migrated endpoints mount through mountApi(), not here. */
export const authRoutes = (): Hono => {
	const app = new Hono();
	return app;
};
