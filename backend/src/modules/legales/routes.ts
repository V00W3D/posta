// TYPE: Functional
// ROLE: Legacy legales routes (empty: all 4 migrated to api/*).
// RESPONSIBILITY: Keeping the mount point stable; mountApi() serves the endpoints.
// MAIN OPERATION: legalesRoutes answers an empty app (mountApi does the work).

import { Hono } from 'hono';

/**
 * Empty by design: migrated endpoints mount through mountApi(), not here.
 * Los contratos viven en cada archivo de api/modules/legales.
 */
export const legalesRoutes = (): Hono => {
	const app = new Hono();
	return app;
};
