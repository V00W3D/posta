// TYPE: Contract
// ROLE: Envelope de error `{error:{code,message}}` compartido back+front.
// RESPONSIBILITY: Declarar el código y la forma del envelope de error.
// DEFINED: ErrorCode, ErrorEnvelope, CODIGOS_ERROR, ErrorValidacion, errorValidacion.

// Fuente única: el backend lo construye en src/api/errors/on-error.ts (codeOf +
// notFound/onError) y el frontend lo parseaba en $lib/core/http.ts
// (toApiError). Mismos códigos, sin cambiar el cable.
// ErrorValidacion es la forma EX-03/400 de la card FUND-03: el backend la
// envuelve en HTTPException 400 y el frontend lee `field` para el foco y
// `message` bajo el campo.

/** Códigos del envelope, espejo de `codigoDe` del backend. */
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

/** Error de validación EX-03 (FUND-03): forma `{code, field, message}` que
 *  producen cliente y servidor con el mismo mensaje de `posta-shared`. */
export interface ErrorValidacion {
	code: 'VALIDATION';
	field: string;
	message: string;
}

/** Construye un `{code, field, message}` de validación. */
export function errorValidacion(field: string, message: string): ErrorValidacion {
	return { code: 'VALIDATION', field, message };
}
