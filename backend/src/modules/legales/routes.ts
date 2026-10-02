// TYPE: Functional
// ROLE: Mapa de rutas de legales: método+path → endpoints del patrón nuevo.
// RESPONSIBILITY: Montar las 4 rutas de legales (3 docs + aceptación).
// MAIN OPERATION: legalesRoutes monta GET /terminos|/privacidad|/normas y POST /me/terminos.

import { Hono } from 'hono';
import { getTerms } from '../../api/modules/legales/get-terms.ts';
import { getPrivacy } from '../../api/modules/legales/get-privacy.ts';
import { getRules } from '../../api/modules/legales/get-rules.ts';
import { acceptTerms } from '../../api/modules/legales/accept-terms.ts';

/**
 * Monta las 4 rutas de legales desde los endpoints del patrón nuevo.
 * Los contratos viven en cada archivo de api/modules/legales.
 */
export const legalesRoutes = (): Hono => {
	const app = new Hono();
	app.route('/', getTerms);
	app.route('/', getPrivacy);
	app.route('/', getRules);
	app.route('/', acceptTerms);
	return app;
};
