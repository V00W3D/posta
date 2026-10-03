// TYPE: Functional
// ROLE: Reglas puras de Mis datos y baja de cuenta (UI-18)
// RESPONSIBILITY: Validar la baja con clave+BAJA y el aviso de copia diaria
// MAIN OPERATION: puedeDarDeBaja + esLimiteDiarioDeDatos

/** Aviso exacto de la card cuando ya se pidió la copia hoy (CU-UI-18-02). */
export const AVISO_COPIA_DIARIA = 'Podés pedir una copia por día.';

/** Propósito: la baja solo se habilita con clave no vacía y BAJA exacto. */
export const puedeDarDeBaja = (clave: string, texto: string): boolean => {
	return clave.trim().length > 0 && texto.trim() === 'BAJA';
}

/** Propósito: un 429 al pedir la copia es el límite diario, no un error genérico. */
export const esLimiteDiarioDeDatos = (status: number): boolean => {
	return status === 429;
}
