// TYPE: Functional
// ROLE: Legacy postas routes (empty: all 22 migrated to api/*).
// RESPONSIBILITY: Keeping the mount point stable; mountApi() serves the endpoints.
// MAIN OPERATION: postasRoutes answers an empty app (mountApi does the work).

import { Hono } from 'hono';

/** Empty by design: migrated endpoints mount through mountApi(), not here. */
export const postasRoutes = (): Hono => {
	const app = new Hono();
	return app;
};
