// TYPE: Functional
// ROLE: Normalizador único de throws de los endpoints (catch automático).
// RESPONSIBILITY: Dejar pasar lo que ya trae estado (HTTPException, ErrorCampo)
// y traducir lo demás (base por SQLSTATE, resto 500 genérico).
// MAIN OPERATION: normalizeThrow(e) nunca vuelve: tira lo normalizado.

import { HTTPException } from 'hono/http-exception';
import { ErrorCampo } from 'posta-shared';
import { fromDbError } from './pgerrors.ts';

/**
 * Normalizes any throw from an anonymous endpoint function.
 * - HTTPException and ErrorCampo pass through untouched: they already carry
 *   the exact status, code and field the client must see.
 * - Database errors map by SQLSTATE class (unique→409, bad data→400,
 *   connection down→503); internals never leak to the client.
 * - Anything else becomes a generic 500 with no details.
 * The global onError then renders the envelope; this catch guarantees the
 * normalization even when the sub-app runs outside createApp (tests).
 */
export const normalizeThrow = (e: unknown): never => {
	if (e instanceof HTTPException || e instanceof ErrorCampo) throw e;
	throw fromDbError(e);
};
