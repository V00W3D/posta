// TYPE: Contract
// ROLE: Envelope de error `{error:{code,message}}` compartido back+front.
// RESPONSIBILITY: Declarar el código y la forma del envelope de error.
// DEFINED: ErrorCode, ErrorEnvelope, ERROR_CODES, ValidationError, validationError.

// Fuente única: el backend lo construye en src/api/errors/on-error.ts (codeOf +
// notFound/onError) y el frontend lo parseaba en $lib/core/http.ts
// (toApiError). Mismos códigos, sin cambiar el cable.
// ValidationError es la forma EX-03/400 de la card FUND-03: el backend la
// envuelve en HTTPException 400 y el frontend lee `field` para el foco y
// `message` bajo el campo.

/** Códigos del envelope, espejo de `codigoDe` del backend. */
export const ERROR_CODES = [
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

/** Código de error del envelope `{error:{code,message}}`. */
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Envelope que viaja por el cable: `{error:{code,message}}`. */
export type ErrorEnvelope = {
	error: { code: ErrorCode; message: string };
};

/** Error de validación EX-03 (FUND-03): forma `{code, field, message}` que
 *  producen cliente y servidor con el mismo mensaje de `backend/src/contracts`. */
export type ValidationError = {
	code: 'VALIDATION';
	field: string;
	message: string;
};

/** Construye un `{code, field, message}` de validación. */
export const validationError = (field: string, message: string): ValidationError => {
	return { code: 'VALIDATION', field, message };
}
