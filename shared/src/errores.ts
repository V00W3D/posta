// TYPE: Contract
// ROLE: Envelope de error `{error:{code,message}}` compartido back+front.
// RESPONSIBILITY: Declarar el código y la forma del envelope de error.
// DEFINED: ErrorCode, ErrorEnvelope, CODIGOS_ERROR.

// Fuente única: el backend-ts lo construía en src/config/http.ts (codigoDe +
// notFound/onError) y el frontend lo parseaba en $lib/core/http.ts
// (toApiError). Mismos códigos, sin cambiar el cable.

/** Códigos del envelope, espejo de `codigoDe` del backend-ts. */
export const CODIGOS_ERROR = [
	'VALIDATION',
	'UNAUTHORIZED',
	'FORBIDDEN',
	'NOT_FOUND',
	'CONFLICT',
	'PAYLOAD_TOO_LARGE',
	'TOO_MANY_REQUESTS',
	'UNAVAILABLE',
	'INTERNAL'
] as const;

export type ErrorCode = (typeof CODIGOS_ERROR)[number];

/** Envelope que viaja por el cable: `{error:{code,message}}`. */
export interface ErrorEnvelope {
	error: { code: ErrorCode; message: string };
}
