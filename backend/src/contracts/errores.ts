// TYPE: Contract
// ROLE: Error de validación `{code, field, message}` compartido back+front.
// RESPONSIBILITY: Declarar la forma EX-03/400 y su constructora.
// DEFINED: ValidationError, validationError.

// Fuente única: el backend la envuelve en HTTPException 400 y el frontend
// lee `field` para el foco y `message` bajo el campo (FUND-03).
// ValidationError es la forma EX-03/400 de la card FUND-03: misma forma en
// cliente y servidor con el mismo mensaje de `backend/src/contracts`.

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
