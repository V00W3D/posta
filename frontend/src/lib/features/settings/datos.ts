// TYPE: Functional
// ROLE: Reglas puras de Mis datos y baja de cuenta (UI-18)
// RESPONSIBILITY: El aviso de copia diaria y el límite 429 de Mis datos
// MAIN OPERATION: esLimiteDiarioDeDatos

/** Aviso exacto de la card cuando ya se pidió la copia hoy (CU-UI-18-02). */
export const AVISO_COPIA_DIARIA = 'Podés pedir una copia por día.';

/**
 * Un 429 al pedir la copia es el límite diario, no un error genérico.
 * @param status - Status HTTP de la respuesta.
 * @returns True si es el límite diario de copia.
 */
/** Símbolo exportado `esLimiteDiarioDeDatos`. */
export const esLimiteDiarioDeDatos = (status: number): boolean => {
	return status === 429;
}
