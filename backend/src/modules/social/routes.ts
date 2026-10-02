// TYPE: Functional
// ROLE: Legacy social routes (empty: all migrated to api/*).
// RESPONSIBILITY: Keeping the mount point stable; mountApi() serves the endpoints.
// MAIN OPERATION: socialRoutes answers an empty app (mountApi does the work).

import { Hono } from 'hono';

/** Empty by design: migrated endpoints mount through mountApi(), not here. */
export const socialRoutes = (): Hono => {
	const app = new Hono();
	return app;
};
