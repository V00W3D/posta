// TYPE: Functional
// ROLE: Reglas puras de Mis datos y baja de cuenta (UI-18)
// RESPONSIBILITY: Validar la baja con clave+BAJA y el aviso de copia diaria
// MAIN OPERATION: puedeDarDeBaja + esLimiteDiarioDeDatos

/** Aviso exacto de la card cuando ya se pidió la copia hoy (CU-UI-18-02). */
export const AVISO_COPIA_DIARIA = 'Podés pedir una copia por día.';

/**
 * La baja solo se habilita con clave no vacía y BAJA exacto.
 * @param key - Clave actual escrita.
 * @param text - Texto de confirmación escrito.
 * @returns True si se puede dar de baja.
 */
/** Símbolo exportado `puedeDarDeBaja`. */
export const puedeDarDeBaja = (key: string, text: string): boolean => {
	return key.trim().length > 0 && text.trim() === 'BAJA';
}

/**
 * Un 429 al pedir la copia es el límite diario, no un error genérico.
 * @param status - Status HTTP de la respuesta.
 * @returns True si es el límite diario de copia.
 */
/** Símbolo exportado `esLimiteDiarioDeDatos`. */
export const esLimiteDiarioDeDatos = (status: number): boolean => {
	return status === 429;
}
