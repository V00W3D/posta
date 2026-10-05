// TYPE: Contract
// ROLE: Errores de validación duplicados para UX (fuente única: backend/src/contracts).
// RESPONSIBILITY: Duplicar FieldError/ValidationError mínimos que usa el frontend.
// DEFINED: FieldError, ValidationError, fieldError, isFieldError, validationError.

/** Error de regla con campo: el frontend muestra `message` bajo el campo. */
export type FieldError = Error & { field: string };
const FIELD_MARK = 'isFieldError';
/** Crea un error de regla con su campo.
 * @param field campo que falló.
 * @param message motivo en rioplatense.
 * @returns el FieldError listo para mostrar. */
export const fieldError = (field: string, message: string): FieldError =>
	Object.assign(new Error(message), { name: 'FieldError', field, [FIELD_MARK]: true });
/** Dice si el valor es un FieldError de `fieldError`.
 * @param e valor a revisar.
 * @returns true si lleva la marca propia de FieldError. */
export const isFieldError = (e: unknown): e is FieldError =>
	e instanceof Error && (e as unknown as Record<string, unknown>)[FIELD_MARK] === true;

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
