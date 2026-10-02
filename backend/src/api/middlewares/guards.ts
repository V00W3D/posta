// TYPE: Functional
// ROLE: La única composición de middlewares por nivel de acceso.
// RESPONSIBILITY: Decidir qué cadena de guards lleva cada contrato según su
// `access` y su método, sin que ningún endpoint repita la combinación.
// MAIN OPERATION: guardsFor(access, method) answers the middleware chain.

import { exigirOrigen, requerirRol, requerirSesion } from '../../modules/auth/guard.ts';
import { limitar } from '../../modules/auth/services/limites.ts';
import type { Contract } from 'posta-shared';

/**
 * Origin guard for writes with a session.
 * Writes (POST/PATCH/PUT/DELETE) carrying a cookie need an explicit Origin
 * (CSRF protection); reads (GET/HEAD) and public routes never do.
 * This mirrors the rule routes.ts always followed, now in one place.
 */
const writeGuards = (access: Contract['access'], method: Contract['method']) =>
	access !== 'public' && method !== 'GET' && method !== 'HEAD' ? [exigirOrigen] : [];

/**
 * Guards for the contract access level.
 * - `public`: nobody is asked anything; the function runs anonymous.
 * - `session`: the caller needs an open session (cookie `posta_sid`); without
 *   it Hono answers 401 before the function ever runs.
 * - `private`: session plus the admin role; non-admins get 403.
 */
const accessGuards = (access: Contract['access']) => {
	if (access === 'private') return [requerirSesion, requerirRol('admin')];
	if (access === 'session') return [requerirSesion];
	return [];
};

/**
 * Full middleware chain for a contract, in run order.
 * Guards run before validation: no point validating an anonymous caller.
 * Rate limit runs after identity: abuse is counted per caller, not per IP noise.
 */
export const guardsFor = (contract: Contract) => [
	...writeGuards(contract.access, contract.method),
	...accessGuards(contract.access),
	...(contract.rate ? [limitar(contract.rate as Parameters<typeof limitar>[0])] : [])
];
