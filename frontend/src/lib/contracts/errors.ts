// GENERADO por bun scripts/gen-contracts.ts — no editar a mano.
// Fuente única: backend/src/contracts/esquemas.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

/** Error de regla con campo: el backend lo envuelve en HTTPException 400
 *  (`Datos inválidos: {campo}: {mensaje}`) y el frontend muestra `mensaje`.
 *  Sin clase: fábrica + predicado (misma identidad por marca propia). */
export type FieldError = Error & { field: string };

/** Constante de regla (viaja al espejo frontend). */
export const FIELD_MARK = 'isFieldError';

/** Crea un error de regla con su campo.
 * @param field campo que falló.
 * @param message motivo en rioplatense.
 * @returns el FieldError listo para envolver en 400. */
export const fieldError = (field: string, message: string): FieldError =>
	Object.assign(new Error(message), { name: 'FieldError', field, [FIELD_MARK]: true });

/** Dice si el valor es un FieldError de `fieldError`.
 * @param e valor a revisar.
 * @returns true si lleva la marca propia de FieldError. */
export const isFieldError = (e: unknown): e is FieldError =>
	e instanceof Error && (e as unknown as Record<string, unknown>)[FIELD_MARK] === true;

// @manual
/** Error de validación EX-03 (FUND-03): forma `{code, field, message}`. */
export type ValidationError = {
	code: 'VALIDATION';
	field: string;
	message: string;
};

/** Construye un `{code, field, message}` de validación. */
export const validationError = (field: string, message: string): ValidationError => {
	return { code: 'VALIDATION', field, message };
}
