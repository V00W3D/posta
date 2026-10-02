// TYPE: Functional
// ROLE: LEGACY vacío — las rutas de world ya viven en api/modules/world/*.
// RESPONSIBILITY: No montar nada (el montaje es único en mountApi).
// MAIN OPERATION: worldRoutes devuelve una app sin rutas.

import { Hono } from 'hono';

/**
 * Legacy vacío: todas las rutas migraron a api/modules/world/*.
 * Se conserva para no romper imports hasta que se borre el cableado viejo.
 */
export const worldRoutes = (): Hono => new Hono();
