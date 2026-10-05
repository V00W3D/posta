// TYPE: Functional
// ROLE: El borde único de errores de la app (onError + notFound de Hono).
// RESPONSIBILITY: Traducir todo throw al envelope {error:{code,field,message}}
// con request_id, loguear una sola vez con el nivel correcto y no filtrar nada.
// MAIN OPERATION: handleError(e, c) responde el envelope; handleNotFound(c) el 404.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../api/telemetry.ts';
import { isFieldError } from '../../contracts/index.ts';
import { fromDbError } from './pgerrors.ts';

/**
 * Maps every HTTP status to the envelope code (same codes AppError used).
 * Unknown 4xx default to VALIDATION; unknown 5xx to INTERNAL.
 */
export const codeOf = (status: number): string => {
	switch (status) {
		case 400:
			return 'VALIDATION';
		case 401:
			return 'UNAUTHORIZED';
		case 403:
			return 'FORBIDDEN';
		case 404:
			return 'NOT_FOUND';
		case 409:
			return 'CONFLICT';
		case 413:
			return 'PAYLOAD_TOO_LARGE';
		case 429:
			return 'TOO_MANY_REQUESTS';
		case 503:
			return 'UNAVAILABLE';
		default:
			return status >= 500 ? 'INTERNAL' : 'VALIDATION';
	}
};

/**
 * Answers 404 when no route matched. Same envelope, no oracle: missing
 * routes look exactly like missing resources.
 */
export const handleNotFound = (c: Context): Response => {
	const rid = c.get('requestId') as string | undefined;
	return c.json({ error: { code: 'NOT_FOUND', message: 'No encontrado', request_id: rid } }, 404);
};

/**
 * Answers a thrown HTTPException as envelope.
 * - Empty message (bare `throw new HTTPException(404)`): voiced with the
 *   contract `outcomes` of this route when declared; generic fallback else.
 * - Own message always wins: specific errors keep their exact words.
 * - Broken native JSON speaks English: normalized to rioplatense.
 * - `cause.retryAfterSecs` travels as Retry-After header (rate limits).
 * - Contract-owned cause fields (e.g. `{code:'suspendida', hasta, motivo}`
 *   from suspended login) travel in the envelope over the generic code.
 */
const answerHttp = (e: HTTPException, c: Context, rid: string | undefined): Response => {
	const codigo = codeOf(e.status);
	// The caller logs with the real request id; the level comes from the status.
	if (e.status >= 500) log.error('app error 5xx', { code: codigo, request_id: rid });
	else if (e.status === 429) log.warn('app error 429', { code: codigo, request_id: rid });
	else log.info('app error 4xx', { code: codigo, request_id: rid });
	// Contract voice: bare throws answer with the declared human message.
	const outcomes = (c.get as (k: string) => unknown)('outcomes') as Record<number, string> | undefined;
	const voiced = e.message === '' ? outcomes?.[e.status] : undefined;
	// Native validator message for broken JSON: normalize to rioplatense.
	const message =
		voiced ??
		(e.status === 400 && e.message === 'Malformed JSON in request body' ? 'Datos inválidos: json inválido' : e.message);
	// Rate-limit wait time travels as a header, not in the body.
	const espera = (e.cause as { retryAfterSecs?: unknown } | undefined)?.retryAfterSecs;
	if (typeof espera === 'number') c.header('Retry-After', String(espera));
	// Extra cause fields belong to the contract: they ride the envelope.
	const extra = e.cause && typeof e.cause === 'object' && !Array.isArray(e.cause) ? (e.cause as Record<string, unknown>) : {};
	const { retryAfterSecs: _ignored, ...resto } = extra;
	return c.json({ error: { code: codigo, message: message, request_id: rid, ...resto } }, e.status as 400);
};

/**
 * The single error edge: every HTTPException goes to the envelope, the rest
 * is a generic 500. Register with `app.onError(handleError)`.
 */
export const handleError = (e: Error, c: Context): Response => {
	const rid = c.get('requestId') as string | undefined;
	// FieldError without controller wrapping: 400 with field (FUND-03).
	if (isFieldError(e))
		return c.json({ error: { code: 'VALIDATION', field: e.field, message: e.message, request_id: rid } }, 400);
	// Expected errors: envelope with their status, logged once by level.
	if (e instanceof HTTPException) return answerHttp(e, c, rid);
	// Unexpected: log with cause, then check the raw Drizzle error underneath;
	// a mapped 4xx answers that, otherwise generic 500 with no details.
	log.error('app error 5xx', { code: 'INTERNAL', causa: String((e as Error)?.message ?? e), request_id: rid });
	const mapped = fromDbError(e);
	if (mapped.status >= 400 && mapped.status < 500) throw mapped;
	return c.json({ error: { code: 'INTERNAL', message: 'Error interno del servidor', request_id: rid } }, 500);
};
