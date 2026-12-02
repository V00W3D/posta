/**
 * TYPE: Functional
 * ROLE: Validación al salir y foco al primer error (DIS-08)
 * RESPONSIBILITY: Dos helpers puros de formulario compartidos
 * MAIN OPERATION: validateOnBlur ejecuta un validador al blur; focusFirst enfoca el primer error
 */

/** Resultado mínimo que entiende focusFirst: mapa campo → mensaje. */
export type FieldErrors = Record<string, string>;

/**
 * Valida al salir del campo (DIS-08: nunca mientras se escribe).
 * @param validate Validador (mensaje o vacío); @param assign Muestra el mensaje; @returns Manejador onblur.
 */
export const validateOnBlur = (validate: () => string, assign: (message: string) => void) => {
	return (): void => {
		assign(validate());
	};
};

/**
 * Lleva el foco al primer campo con error (orden visual = tabulación).
 * @param errors Mapa campo → mensaje; @param order Nombres en orden visual.
 */
export const focusFirst = (errors: FieldErrors, order: readonly string[]): void => {
	requestAnimationFrame(() => {
		for (const field of order) {
			if (errors[field]) {
				document.querySelector<HTMLElement>(`[data-campo="${field}"]`)?.focus();
				return;
			}
		}
		if (errors['legales']) document.querySelector<HTMLElement>(`[data-campo="legales"]`)?.focus();
	});
};
